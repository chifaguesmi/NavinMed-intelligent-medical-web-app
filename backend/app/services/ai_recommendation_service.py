"""
Service de recommandation IA — NavinMed
Combine : Groq LLM + XGBoost ML + RxNorm + OpenFDA
"""
import httpx
import json
import logging
from uuid import UUID
from sqlalchemy.orm import Session

from app.schemas.ai_recommendation import (
    RecommendationRequest, RecommendationResponse,
    MedicationSuggestion, AlertDetail
)
from app.services.rxnorm_service import get_rxcui_batch, check_interactions
from app.services.ml_service import ml_service
from app.services.medication_normalizer import MedicationNormalizer
from app.core.config import settings

logger = logging.getLogger(__name__)
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"


async def build_patient_context(patient_id: UUID, db: Session) -> dict:
    from app.models.patient import Patient
    from app.models.patient_allergy import PatientAllergy

    zero_uuid = "00000000-0000-0000-0000-000000000000"
    if str(patient_id) == zero_uuid:
        return {
            "nom": "Patient non sélectionné",
            "age": "inconnu", "sexe": "inconnu",
            "groupe_sanguin": "inconnu", "antecedents": "",
            "maladies_chroniques": [], "medicaments_actuels": [],
            "allergies": []
        }

    patient  = db.query(Patient).filter(Patient.id == patient_id).first()
    allergies = db.query(PatientAllergy).filter(
        PatientAllergy.patient_id == patient_id
    ).all()

    age_str = "inconnu"
    if patient and patient.date_naissance:
        from datetime import date
        today = date.today()
        age = today.year - patient.date_naissance.year - (
            (today.month, today.day) < (patient.date_naissance.month, patient.date_naissance.day)
        )
        age_str = str(age)

    return {
        "nom":                f"{patient.prenom} {patient.nom}" if patient else "inconnu",
        "age":                age_str,
        "sexe":               patient.sexe if patient else "inconnu",
        "groupe_sanguin":     patient.groupe_sanguin if patient else "inconnu",
        "antecedents":        patient.antecedents if patient else "",
        "maladies_chroniques": patient.chronic_diseases or [],
        "medicaments_actuels": patient.current_medications or [],
        "allergies": [
            {"molecule": a.molecule, "reaction": a.reaction, "severite": a.severity}
            for a in allergies
        ]
    }


async def get_ai_recommendations(
    request: RecommendationRequest,
    db: Session
) -> RecommendationResponse:

    # 1. Contexte patient
    patient_ctx = await build_patient_context(request.patient_id, db)

    # 2. Interactions RxNorm — combine les meds du médecin + meds chroniques du patient
    patient_existing_meds = patient_ctx.get("medicaments_actuels", [])
    all_meds_for_rxnorm = list(dict.fromkeys(request.current_meds + patient_existing_meds))  # déduplique, garde l'ordre

    rxcui_list = []
    if all_meds_for_rxnorm:
        rxcui_list = await get_rxcui_batch(all_meds_for_rxnorm)
        rxcui_list = [r for r in rxcui_list if r]

    rxnorm_interactions = []
    if len(rxcui_list) >= 2:
        rxnorm_interactions = await check_interactions(rxcui_list, drug_names=all_meds_for_rxnorm)

    # 3. Molécules interdites (avec fuzzy matching)
    from app.models.banned_molecule import BannedMolecule
    banned = db.query(BannedMolecule).filter(BannedMolecule.is_active == True).all()
    banned_list = [b.molecule_name for b in banned]

    # 4. Alertes OpenFDA actives (avec fuzzy matching)
    from app.models.drug_alert import DrugAlert
    active_alerts = db.query(DrugAlert).filter(
        DrugAlert.is_active == True,
        DrugAlert.severity.in_(["danger", "critical"])
    ).all()
    alert_meds = [a.molecule_name for a in active_alerts if a.molecule_name]

    # 5. Prompt strict
    system_prompt = """Tu es un système CDSS (Clinical Decision Support System) médical strict.
Tu analyses la cohérence entre le médicament prescrit et le contexte clinique du patient.

RÈGLES ABSOLUES — ORDRE DE PRIORITÉ :

1. HORS SUJET : Si le médicament prescrit ne correspond PAS aux symptômes/motif de consultation,
   génère une alerte de type "hors_sujet" avec severity "warning" ou "danger".

2. ALLERGIE : Si le patient a une allergie au médicament ou à sa famille moléculaire,
   génère une alerte "allergie" avec severity "critical". JAMAIS suggérer ce médicament.

3. INTERACTION : Si le médicament interagit avec les médicaments actuels du patient,
   alerte "interaction" avec severity appropriée.

4. MOLÉCULE INTERDITE : Si la molécule est dans la liste interdite → alerte "banned" severity "critical".

5. safe_to_prescribe = false SI : allergie OU molécule interdite OU hors sujet grave.

Répondre UNIQUEMENT en JSON valide, sans backticks, sans texte autour.

FORMAT JSON :
{
  "suggestions": [
    {
      "name": "nom commercial",
      "generic_name": "DCI",
      "dosage": "ex: 500mg",
      "frequency": "ex: 3 fois par jour",
      "duration_days": 7,
      "justification": "pourquoi ce médicament est adapté",
      "confidence_score": 0.85,
      "priority": "first_line",
      "priority_label": "1ère intention"
    }
  ],
  "alerts": [
    {
      "type": "hors_sujet|allergie|interaction|banned|recall|dosage",
      "severity": "info|warning|danger|critical",
      "message": "explication claire",
      "alternative": "médicament alternatif ou null"
    }
  ],
  "safe_to_prescribe": true,
  "summary": "résumé en 1-2 phrases pour le médecin"
}

RÈGLES POUR priority :
- "first_line" + "1ère intention" → médicament recommandé en premier selon guidelines WHO/HAS
- "second_line" + "2ème intention" → si première intention insuffisante ou contre-indiquée
- "alternative" + "Alternative" → option possible selon contexte patient
- "combination" + "En association" → à combiner avec un autre médicament
- Toujours classer par ordre de priorité (first_line en premier)"""

    # 5. Instructions selon le contexte
    if request.current_meds:
        instructions = f"""
=== INSTRUCTIONS ===
1. Le médecin veut prescrire : {json.dumps(request.current_meds, ensure_ascii=False)}
2. Vérifie si chaque médicament est cohérent avec le motif de consultation
3. Si hors sujet → alerte "hors_sujet"
4. Vérifie les allergies du patient
5. Vérifie les interactions RxNorm
6. Propose des alternatives si nécessaire
7. Base-toi sur les guidelines WHO, FDA, EMA
"""
    else:
        instructions = f"""
=== INSTRUCTIONS ===
Le médecin n'a pas encore prescrit de médicament.
Tu dois OBLIGATOIREMENT générer 2 à 3 suggestions de médicaments adaptés aux symptômes.

RÈGLES :
1. Génère des suggestions concrètes basées sur les symptômes : "{request.symptoms}"
2. Chaque suggestion doit avoir un nom, dosage, fréquence, durée et justification
3. Vérifie les allergies du patient avant de suggérer
4. confidence_score entre 0.7 et 0.95
5. safe_to_prescribe = true si pas de contre-indication détectée
6. Ne génère PAS d'alerte "hors_sujet" si aucun médicament n'est prescrit
7. Base-toi sur les guidelines WHO, FDA, EMA
"""

    user_message = f"""
=== CONTEXTE CLINIQUE DU PATIENT ===
{json.dumps(patient_ctx, ensure_ascii=False, indent=2)}

=== MOTIF DE CONSULTATION / SYMPTÔMES ===
{request.symptoms}

=== MÉDICAMENT(S) QUE LE MÉDECIN VEUT PRESCRIRE ===
{json.dumps(request.current_meds, ensure_ascii=False) if request.current_meds else "AUCUN — génère des suggestions adaptées aux symptômes"}

=== INTERACTIONS DÉTECTÉES VIA RXNORM (NIH) ===
{json.dumps(rxnorm_interactions, ensure_ascii=False)}

=== MOLÉCULES INTERDITES ===
{json.dumps(banned_list, ensure_ascii=False)}

=== ALERTES SÉCURITÉ OPENFDA ACTIVES ===
{json.dumps(alert_meds, ensure_ascii=False)}

{instructions}

Génère la réponse JSON maintenant.
"""

    # 6. Appel Groq API
    def _groq_unavailable_response() -> RecommendationResponse:
        """Réponse dégradée quand Groq est indisponible — ne bloque pas le médecin."""
        return RecommendationResponse(
            suggestions=[],
            alerts=[AlertDetail(
                type="system_unavailable",
                severity="danger",
                message="Service IA temporairement indisponible — recommandations non générées. "
                        "Le médecin conserve la décision finale.",
                alternative=None,
            )],
            safe_to_prescribe=False,
            summary="Service IA indisponible. Veuillez réessayer ou consulter les guidelines manuellement.",
            ml_insights=None,
        )

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                GROQ_API_URL,
                headers={
                    "Authorization": f"Bearer {settings.GROQ_API_KEY}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": "llama-3.3-70b-versatile",
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user",   "content": user_message}
                    ],
                    "temperature": 0.1,
                    "max_tokens":  2000
                }
            )
            result = response.json()
    except (httpx.TimeoutException, httpx.ConnectError, httpx.NetworkError) as exc:
        logger.error(f"Groq API injoignable : {exc}")
        return _groq_unavailable_response()

    if response.status_code != 200:
        logger.error(f"Groq API error {response.status_code}: {result.get('error', 'Unknown')}")
        return _groq_unavailable_response()

    if "error" in result or "choices" not in result or not result["choices"]:
        logger.error(f"Groq API réponse invalide : {str(result)[:200]}")
        return _groq_unavailable_response()

    raw_text = result["choices"][0]["message"]["content"].strip()
    if raw_text.startswith("```json"): raw_text = raw_text[7:]
    if raw_text.startswith("```"):     raw_text = raw_text[3:]
    if raw_text.endswith("```"):       raw_text = raw_text[:-3]
    raw_text = raw_text.strip()

    # Extract JSON block if Groq prepended/appended prose
    brace_start = raw_text.find("{")
    brace_end   = raw_text.rfind("}")
    if brace_start != -1 and brace_end != -1:
        raw_text = raw_text[brace_start : brace_end + 1]

    try:
        ai_data = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        raise Exception(f"Groq returned invalid JSON: {exc}. Raw: {raw_text[:300]}")

    # 7. Vérification post-Groq avec fuzzy matching (sécurité supplémentaire)
    suggestions_final = []
    for s in ai_data.get("suggestions", []):
        med_name = s.get("name", "")

        # Vérifier banned molecules avec fuzzy matching
        is_banned, banned_match = MedicationNormalizer.fuzzy_match(med_name, banned_list, threshold=0.75)
        if is_banned:
            logger.warning(f"Suggestion '{med_name}' matched banned molecule '{banned_match}'")
            continue

        # Vérifier allergies avec fuzzy matching
        allergy_molecules = [a.get("molecule", "") for a in patient_ctx["allergies"]]
        is_allergic, allergy_match = MedicationNormalizer.fuzzy_match(med_name, allergy_molecules, threshold=0.75)
        if is_allergic:
            logger.warning(f"Suggestion '{med_name}' matched patient allergy '{allergy_match}' — excluded")
            continue

        # Score ML pour ce médicament
        ml_score  = ml_service.score_medication(
            symptoms   = request.symptoms,
            medication = med_name
        )
        # Score hybride : 70% LLM + 30% ML
        llm_score    = float(s.get("confidence_score", 0.8))
        hybrid_score = round(0.7 * llm_score + 0.3 * ml_score, 3)

        suggestions_final.append(MedicationSuggestion(
            name             = med_name,
            generic_name     = s.get("generic_name", ""),
            dosage           = s.get("dosage"),
            frequency        = s.get("frequency"),
            duration_days    = s.get("duration_days"),
            justification    = s.get("justification", ""),
            confidence_score = hybrid_score,
            source           = f"groq+drbert (ML:{ml_score:.2f})",
            added_by_ai      = True,
            priority         = s.get("priority"),
            priority_label   = s.get("priority_label"),
        ))

    alerts = [AlertDetail(**a) for a in ai_data.get("alerts", [])]

    # 8. Insights ML
    ml_insights = ml_service.get_insights(
        symptoms    = request.symptoms,
        medications = [s.name for s in suggestions_final]
    )

    return RecommendationResponse(
        suggestions       = suggestions_final,
        alerts            = alerts,
        safe_to_prescribe = ai_data.get("safe_to_prescribe", True),
        summary           = ai_data.get("summary", ""),
        ml_insights       = ml_insights,
    )