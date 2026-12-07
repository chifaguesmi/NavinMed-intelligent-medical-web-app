import logging
import time
import httpx
import asyncio
from typing import Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)

RXNORM_BASE = "https://rxnav.nlm.nih.gov/REST"
_TIMEOUT    = httpx.Timeout(connect=5.0, read=8.0, write=5.0, pool=5.0)
_CACHE_TTL  = 3600  # 1 heure

# Cache avec TTL : {drug_name.lower() -> (rxcui_id, expiry_timestamp)}
_RXCUI_CACHE: Dict[str, Tuple[Optional[str], float]] = {}


def _cache_get(key: str) -> Optional[str]:
    entry = _RXCUI_CACHE.get(key)
    if entry and time.time() < entry[1]:
        return entry[0]
    if entry:
        del _RXCUI_CACHE[key]  # Expirée
    return None


def _cache_set(key: str, value: Optional[str]) -> None:
    _RXCUI_CACHE[key] = (value, time.time() + _CACHE_TTL)

# Local fallback: common interaction pairs (drug_a, drug_b, severity, description)
_LOCAL_INTERACTIONS: List[Dict] = [
    {"drug_a": "warfarine", "drug_b": "aspirine",     "severity": "high",     "description": "Risque hémorragique augmenté"},
    {"drug_a": "warfarin",  "drug_b": "aspirin",      "severity": "high",     "description": "Increased bleeding risk"},
    {"drug_a": "warfarine", "drug_b": "ibuprofène",   "severity": "high",     "description": "Risque hémorragique augmenté"},
    {"drug_a": "warfarin",  "drug_b": "ibuprofen",    "severity": "high",     "description": "Increased bleeding risk"},
    {"drug_a": "methotrexate", "drug_b": "amoxicilline", "severity": "moderate", "description": "Toxicité du méthotrexate augmentée"},
    {"drug_a": "methotrexate", "drug_b": "amoxicillin",  "severity": "moderate", "description": "Increased methotrexate toxicity"},
    {"drug_a": "lithium",   "drug_b": "ibuprofène",   "severity": "high",     "description": "Augmentation de la lithiémie"},
    {"drug_a": "lithium",   "drug_b": "ibuprofen",    "severity": "high",     "description": "Increased lithium levels"},
    {"drug_a": "simvastatine", "drug_b": "amiodarone","severity": "high",     "description": "Risque de myopathie"},
    {"drug_a": "simvastatin",  "drug_b": "amiodarone","severity": "high",     "description": "Risk of myopathy"},
    {"drug_a": "clopidogrel",  "drug_b": "oméprazole","severity": "moderate", "description": "Réduction de l'effet antiplaquettaire"},
    {"drug_a": "clopidogrel",  "drug_b": "omeprazole","severity": "moderate", "description": "Reduced antiplatelet effect"},
    {"drug_a": "digoxine",  "drug_b": "amiodarone",   "severity": "high",     "description": "Toxicité de la digoxine augmentée"},
    {"drug_a": "digoxin",   "drug_b": "amiodarone",   "severity": "high",     "description": "Increased digoxin toxicity"},
]


def _local_interactions(names: List[str]) -> List[Dict]:
    """Check local fallback interaction table."""
    lower = [n.lower() for n in names]
    found = []
    for row in _LOCAL_INTERACTIONS:
        if row["drug_a"].lower() in lower and row["drug_b"].lower() in lower:
            found.append(row)
    return found


async def get_rxcui(drug_name: str) -> Optional[str]:
    """Returns the RxCUI for a drug name, or None if unreachable. Caches results with TTL."""
    cache_key = drug_name.lower()
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            r = await client.get(
                f"{RXNORM_BASE}/rxcui.json",
                params={"name": drug_name, "search": 1}
            )
            data = r.json()
            rxcui = data["idGroup"]["rxnormId"][0]
            _cache_set(cache_key, rxcui)
            return rxcui
    except (httpx.TimeoutException, httpx.ConnectError, httpx.NetworkError):
        logger.warning(f"RxNorm injoignable pour '{drug_name}' — ignoré")
        return None
    except (KeyError, IndexError):
        return None
    except Exception as e:
        logger.error(f"RxNorm erreur inattendue pour '{drug_name}': {e}")
        return None


async def get_rxcui_batch(drug_names: List[str]) -> List[Optional[str]]:
    """Fetch RxCUI values for multiple drugs in parallel (batch). Returns list in same order."""
    tasks = [get_rxcui(name) for name in drug_names]
    return await asyncio.gather(*tasks, return_exceptions=False)


async def check_interactions(rxcui_list: List[str], drug_names: List[str] = None) -> List[Dict]:
    """
    Check interactions via RxNorm API.
    Falls back to local table if the API is unreachable.
    """
    if len(rxcui_list) < 2:
        return []

    try:
        rxcuis_str = "+".join(rxcui_list)
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            r = await client.get(
                f"{RXNORM_BASE}/interaction/list.json",
                params={"rxcuis": rxcuis_str}
            )
            data = r.json()

        interactions = []
        for group in data.get("fullInteractionTypeGroup", []):
            for itype in group.get("fullInteractionType", []):
                for pair in itype.get("interactionPair", []):
                    interactions.append({
                        "drug_a":      pair["interactionConcept"][0]["minConceptItem"]["name"],
                        "drug_b":      pair["interactionConcept"][1]["minConceptItem"]["name"],
                        "severity":    pair.get("severity", "unknown"),
                        "description": pair.get("description", "")
                    })
        return interactions

    except (httpx.TimeoutException, httpx.ConnectError, httpx.NetworkError):
        logger.warning("RxNorm injoignable — fallback interactions local")
        return _local_interactions(drug_names or [])
    except Exception as e:
        logger.error(f"RxNorm check_interactions erreur : {e} — fallback local")
        return _local_interactions(drug_names or [])
