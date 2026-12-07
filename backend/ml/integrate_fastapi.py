"""
Test d'intégration du modèle ML avant branchement FastAPI.
"""
import joblib
import numpy as np

print("Chargement des modèles...")
xgb_model = joblib.load("models/xgboost_model.pkl")
tfidf     = joblib.load("models/tfidf_vectorizer.pkl")
print("Modèles chargés ✓")

def predict_medication_fit(symptoms: str, medication: str) -> dict:
    """
    Prédit si un médicament est adapté aux symptômes donnés.
    Retourne : score de pertinence + décision + confiance
    """
    input_text = f"{symptoms} [MED] {medication}"
    vector     = tfidf.transform([input_text])
    proba      = xgb_model.predict_proba(vector)[0]
    
    score_adapte   = round(float(proba[1]), 4)
    score_inadapte = round(float(proba[0]), 4)
    is_adapted     = score_adapte >= 0.5
    
    return {
        "medication":       medication,
        "symptoms":         symptoms[:80] + "..." if len(symptoms) > 80 else symptoms,
        "is_adapted":       is_adapted,
        "confidence":       score_adapte if is_adapted else score_inadapte,
        "score_adapte":     score_adapte,
        "score_inadapte":   score_inadapte,
        "decision":         "ADAPTÉ ✅" if is_adapted else "INADAPTÉ ❌",
    }

# ── Tests de validation ────────────────────────────────────────
print("\n" + "="*60)
print("TESTS DE VALIDATION")
print("="*60)

test_cases = [
    # symptômes EXACTEMENT comme dans le dataset Kaggle + médicament du dataset
    ("continuous_sneezing shivering chills watering_from_eyes", "Cétirizine 10mg",        True),
    ("continuous_sneezing shivering chills watering_from_eyes", "Rifampicine 600mg",       False),
    ("skin_rash nodal_skin_eruptions dischromic_patches",       "Fluconazole 150mg",       True),
    ("skin_rash nodal_skin_eruptions dischromic_patches",       "Aspirine 300mg",           False),
    ("chest_pain breathlessness sweating",                      "Aspirine 300mg",           True),
    ("chest_pain breathlessness sweating",                      "Lopéramide 2mg",           False),
    ("vomiting headache nausea loss_of_appetite",               "Métoclopramide 10mg",      True),
    ("vomiting headache nausea loss_of_appetite",               "Amoxicilline 500mg",       False),
    ("cough fever fatigue breathlessness",                      "Azithromycine 500mg",      True),
    ("cough fever fatigue breathlessness",                      "Metformine 500mg",         False),
]

correct = 0
for symptoms, medication, expected in test_cases:
    result   = predict_medication_fit(symptoms, medication)
    ok       = result["is_adapted"] == expected
    correct += int(ok)
    status   = "✅" if ok else "❌"
    print(f"{status} {medication:<30} → {result['decision']} (conf: {result['confidence']:.3f})")

print(f"\nPrécision sur cas de test : {correct}/{len(test_cases)} ({100*correct//len(test_cases)}%)")
print("="*60)