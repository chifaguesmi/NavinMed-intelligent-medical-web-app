"""
Test d'intégration DrBERT avant branchement FastAPI.
Vérifie que le modèle fine-tuné fonctionne correctement
sur des cas cliniques réels en médecine générale française.
"""
import torch
import numpy as np
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from pathlib import Path

MODEL_PATH = Path("models/drbert_finetuned_v2")

print("="*60)
print("TEST D'INTÉGRATION — DrBERT MÉDECINE GÉNÉRALE FR")
print("="*60)

# Chargement
print("\nChargement du modèle fine-tuné...")
tokenizer = AutoTokenizer.from_pretrained(MODEL_PATH)
model     = AutoModelForSequenceClassification.from_pretrained(MODEL_PATH)
model.eval()
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model  = model.to(device)
print(f"Modèle chargé ✓ — Device : {device}")


def predict(symptoms: str, medication: str) -> dict:
    text    = f"{symptoms} [MED] {medication}"
    inputs  = tokenizer(text, return_tensors="pt",
                        truncation=True, padding=True,
                        max_length=128).to(device)
    with torch.no_grad():
        logits = model(**inputs).logits
    probas     = torch.softmax(logits, dim=1)[0]
    score      = round(float(probas[1]), 4)
    is_adapted = score >= 0.5
    return {
        "medication":   medication,
        "is_adapted":   is_adapted,
        "score":        score,
        "decision":     "ADAPTÉ ✅" if is_adapted else "INADAPTÉ ❌",
    }


# ── Tests de validation ────────────────────────────────────────
print("\n" + "="*60)
print("TESTS DE VALIDATION — CAS CLINIQUES RÉELS")
print("="*60)

test_cases = [
    # (symptômes FR, médicament, attendu, description)
    (
        "éternuements continus, larmoiements, congestion nasale, rhinorrhée claire",
        "Cétirizine 10mg", True,
        "Allergie → antihistaminique"
    ),
    (
        "éternuements continus, larmoiements, congestion nasale, rhinorrhée claire",
        "Metformine 500mg", False,
        "Allergie → antidiabétique INADAPTÉ"
    ),
    (
        "toux productive avec expectorations purulentes, fièvre 39°C, dyspnée",
        "Amoxicilline 1g", True,
        "Pneumonie → antibiotique"
    ),
    (
        "toux productive avec expectorations purulentes, fièvre 39°C, dyspnée",
        "Losartan 50mg", False,
        "Pneumonie → antihypertenseur INADAPTÉ"
    ),
    (
        "céphalées occipitales matinales, vertiges, palpitations, fatigue",
        "Amlodipine 5mg", True,
        "HTA → inhibiteur calcique"
    ),
    (
        "céphalées occipitales matinales, vertiges, palpitations, fatigue",
        "Fluconazole 150mg", False,
        "HTA → antifongique INADAPTÉ"
    ),
    (
        "polyurie, polydipsie, fatigue chronique, vision floue, glycémie élevée",
        "Metformine 500mg", True,
        "Diabète type 2 → biguanide"
    ),
    (
        "polyurie, polydipsie, fatigue chronique, vision floue, glycémie élevée",
        "Sumatriptan 50mg", False,
        "Diabète → triptan INADAPTÉ"
    ),
    (
        "brûlures mictionnelles, pollakiurie, urines troubles, douleur sus-pubienne",
        "Fosfomycine 3g", True,
        "Infection urinaire → antibiotique urinaire"
    ),
    (
        "brûlures mictionnelles, pollakiurie, urines troubles, douleur sus-pubienne",
        "Amlodipine 5mg", False,
        "Infection urinaire → antihypertenseur INADAPTÉ"
    ),
    (
        "céphalées unilatérales pulsatiles, photophobie, phonophobie, nausées",
        "Sumatriptan 50mg", True,
        "Migraine → triptan"
    ),
    (
        "fièvre élevée brutale 39°C, myalgies, arthralgies, toux sèche, frissons",
        "Paracétamol 1g", True,
        "Grippe → antipyrétique"
    ),
    (
        "fièvre élevée brutale 39°C, myalgies, arthralgies, toux sèche, frissons",
        "Ciprofloxacine 500mg", False,
        "Grippe → antibiotique INADAPTÉ (grippe virale)"
    ),
]

correct = 0
for symptoms, medication, expected, description in test_cases:
    result = predict(symptoms, medication)
    ok     = result["is_adapted"] == expected
    correct += int(ok)
    status = "✅" if ok else "❌"
    print(f"{status} [{description}]")
    print(f"   Médicament : {medication}")
    print(f"   Décision   : {result['decision']} (score: {result['score']:.3f})")
    print()

precision = correct / len(test_cases) * 100
print("="*60)
print(f"Précision sur cas de test : {correct}/{len(test_cases)} ({precision:.0f}%)")
print("="*60)

if precision >= 90:
    print("\n✅ DrBERT validé — prêt pour intégration FastAPI")
else:
    print("\n⚠️  Résultats insuffisants — vérifier le modèle")