"""
Service ML — DrBERT médecine générale française + XGBoost backup
Intégré dans le pipeline de recommandation NavinMed.
Score hybride : 70% Groq LLM + 30% DrBERT
"""
import logging
import joblib
import unicodedata
from pathlib import Path
from typing import List, Optional
from threading import Lock

try:
    import torch
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False
    torch = None

logger = logging.getLogger(__name__)

DRBERT_PATH = Path(__file__).parent.parent.parent / "ml" / "models" / "drbert_finetuned_v2"
XGB_PATH    = Path(__file__).parent.parent.parent / "ml" / "models"


class MLRecommendationService:
    def __init__(self):
        self._drbert_model     = None
        self._drbert_tokenizer = None
        self._xgb_model        = None
        self._tfidf            = None
        self._device           = torch.device("cuda" if torch.cuda.is_available() else "cpu") if TORCH_AVAILABLE else None
        self._loaded           = False
        self._load_lock        = Lock()

    def _load(self):
        if self._loaded:
            return

        with self._load_lock:
            if self._loaded:
                return

            if not TORCH_AVAILABLE:
                logger.warning("torch non disponible — utilisation de XGBoost uniquement")
                try:
                    xgb_file   = XGB_PATH / "xgboost_model.pkl"
                    tfidf_file = XGB_PATH / "tfidf_vectorizer.pkl"
                    if xgb_file.exists() and tfidf_file.exists():
                        self._xgb_model = joblib.load(xgb_file)
                        self._tfidf     = joblib.load(tfidf_file)
                        self._loaded    = True
                        logger.info("XGBoost chargé (torch indisponible)")
                except Exception as e:
                    logger.error(f"XGBoost aussi indisponible : {e}")
                return

            try:
                import sys
                sys.path.insert(0, str(Path(__file__).parent.parent.parent / "ml"))

                from transformers import AutoModelForSequenceClassification, PreTrainedTokenizerFast

                drbert_path = str(DRBERT_PATH)
                logger.info(f"Tentative chargement DrBERT : {drbert_path}")

                tokenizer_json = DRBERT_PATH / "tokenizer.json"
                if not tokenizer_json.exists():
                    sp_files = list(DRBERT_PATH.glob("*.model"))
                    if not sp_files:
                        raise FileNotFoundError(
                            f"tokenizer.json absent et aucun fichier .model dans {DRBERT_PATH}. "
                            "Vérifiez que le modèle DrBERT est correctement installé."
                        )
                    logger.info(f"tokenizer.json absent — génération depuis {sp_files[0].name}")
                    from tokenizers import SentencePieceUnigramTokenizer
                    sp_tok = SentencePieceUnigramTokenizer.from_spm(str(sp_files[0]))
                    fast_tok = PreTrainedTokenizerFast(tokenizer_object=sp_tok)
                    fast_tok.save_pretrained(drbert_path)
                    logger.info("tokenizer.json généré")

                self._drbert_tokenizer = PreTrainedTokenizerFast.from_pretrained(drbert_path)
                logger.info("Tokenizer DrBERT chargé")

                self._drbert_model = AutoModelForSequenceClassification.from_pretrained(drbert_path)
                logger.info("Modèle DrBERT chargé")

                self._drbert_model = self._drbert_model.to(self._device)
                self._drbert_model.eval()

                self._loaded = True
                logger.info(f"DrBERT prêt sur {self._device}")

                try:
                    xgb_file   = XGB_PATH / "xgboost_model.pkl"
                    tfidf_file = XGB_PATH / "tfidf_vectorizer.pkl"
                    if xgb_file.exists() and tfidf_file.exists():
                        self._xgb_model = joblib.load(xgb_file)
                        self._tfidf     = joblib.load(tfidf_file)
                        logger.info("XGBoost backup chargé")
                except Exception as xgb_err:
                    logger.warning(f"XGBoost non disponible (non bloquant) : {xgb_err}")

            except Exception as e:
                import traceback
                logger.error(f"Erreur chargement DrBERT : {e}\n{traceback.format_exc()}")
                try:
                    self._xgb_model = joblib.load(XGB_PATH / "xgboost_model.pkl")
                    self._tfidf     = joblib.load(XGB_PATH / "tfidf_vectorizer.pkl")
                    self._loaded    = True
                    logger.info("Fallback XGBoost chargé")
                except Exception as e2:
                    logger.error(f"Fallback XGBoost aussi indisponible : {e2}")

    @staticmethod
    def _normalize(text: str) -> str:
        """Supprime les accents pour robustesse des tokens TF-IDF."""
        return unicodedata.normalize("NFD", text.lower()).encode("ascii", "ignore").decode()

    def _calibrate_score(self, raw_score: float) -> float:
        """Calibre le score DrBERT pour éviter les valeurs extrêmes (0.0 ou 1.0)."""
        calibrated = 0.1 + 0.8 * raw_score
        return round(calibrated, 4)

    def _score_drbert(self, symptoms: str, medication: str) -> Optional[float]:
        """Score DrBERT — retourne None si indisponible."""
        if not TORCH_AVAILABLE or not self._drbert_model or not self._drbert_tokenizer:
            return None
        try:
            text   = f"{symptoms} [MED] {medication}"
            inputs = self._drbert_tokenizer(
                text,
                return_tensors="pt",
                truncation=True,
                padding=True,
                max_length=128
            ).to(self._device)

            with torch.no_grad():
                logits = self._drbert_model(**inputs).logits

            probas    = torch.softmax(logits, dim=1)[0]
            raw_score = float(probas[1])
            return self._calibrate_score(raw_score)
        except Exception as e:
            logger.error(f"Erreur DrBERT score : {e}")
            return None

    def _score_xgboost(self, symptoms: str, medication: str) -> Optional[float]:
        """Score XGBoost — retourne None si indisponible."""
        if not self._xgb_model or not self._tfidf:
            return None
        try:
            text   = self._normalize(f"{symptoms} [MED] {medication}")
            vector = self._tfidf.transform([text])
            proba  = self._xgb_model.predict_proba(vector)[0]
            return round(float(proba[1]), 4)
        except Exception as e:
            logger.error(f"Erreur XGBoost score : {e}")
            return None

    def score_medication(self, symptoms: str, medication: str) -> float:
        """Score principal — utilise DrBERT en priorité, XGBoost en backup."""
        self._load()
        if not self._loaded:
            return 0.5

        score = self._score_drbert(symptoms, medication)
        if score is not None:
            return score

        score = self._score_xgboost(symptoms, medication)
        if score is not None:
            return score

        return 0.5

    def score_batch(self, symptoms: str, medications: List[str]) -> List[dict]:
        """Score une liste de médicaments en séquence."""
        self._load()
        results = []
        for med in medications:
            score = self.score_medication(symptoms, med)
            results.append({
                "medication": med,
                "ml_score":   score,
                "ml_adapted": score >= 0.5,
                "ml_model":   "DrBERT" if self._drbert_model else "XGBoost",
            })
        return sorted(results, key=lambda x: x["ml_score"], reverse=True)

    def get_insights(self, symptoms: str, medications: List[str]) -> dict:
        """Retourne les insights ML complets pour enrichir la réponse Groq."""
        self._load()
        scores = self.score_batch(symptoms, medications)
        return {
            "ml_model":     "DrBERT (Médecine Générale FR)" if self._drbert_model else "XGBoost",
            "ml_scores":    scores,
            "ml_top_pick":  scores[0]["medication"] if scores else None,
            "ml_available": self._loaded,
            "device":       str(self._device),
        }

    @property
    def is_ready(self) -> bool:
        self._load()
        return self._loaded


ml_service = MLRecommendationService()
