"""
Option C — Évaluation DrBERT V2 sur données bruitées (style clinique réel)
Teste la généralisation sur : abréviations, accents manquants, darija tunisien,
notes télégraphiques, présentations ambiguës.
"""
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import torch
import numpy as np
import json
from pathlib import Path
from transformers import PreTrainedTokenizerFast, AutoModelForSequenceClassification
from sklearn.metrics import (
    accuracy_score, f1_score, precision_score,
    recall_score, roc_auc_score, classification_report
)

MODEL_PATH = "models/drbert_finetuned_v2"
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# ── Jeu de test bruité ────────────────────────────────────────────────────────
# Chaque entrée : (symptoms_text_bruité, médicament, label, catégorie_bruit, pathologie)
NOISY_TESTS = [
    # ── Abréviations médicales ────────────────────────────────────────────────
    ("T°39, courbatures ++, toux seche, asthenie, debut brutal",               "Doliprane 1g",        1, "abréviation", "Grippe"),
    ("T°38.8, myalgies, cephalees, rhinorrhee",                                "Tamiflu 75mg",        1, "abréviation", "Grippe"),
    ("TA 17/11, cephalees matin, vertiges, bourdonnements",                    "Bisoprolol 5mg",      1, "abréviation", "Hypertension artérielle"),
    ("HTA stade 2, tension elev, essoufflement effort",                        "Triatec 5mg",         1, "abréviation", "Hypertension artérielle"),
    ("toux prod ++, T°39.5, dyspnee effort, doul thoracique, crachat jaune",   "Augmentin 1g",        1, "abréviation", "Pneumonie"),
    ("glycemie 1.8 jeun, polyurie ++, polydipsie, poids ↓ 5kg/mois",          "Glucophage 1000mg",   1, "abréviation", "Diabète type 2"),
    ("cystite aigu, dysurie, pollakiurie, urines troubles",                    "Ciflox 500mg",        1, "abréviation", "Infection urinaire"),
    ("migraines unilat, photophobie ++, nausees, aura visuelle 20min",         "Imigrane 50mg",       1, "abréviation", "Migraine"),
    ("diarrhee 5x/j, vomissements, nausees, T°38, deshydrat legere",           "Imodium 2mg",         1, "abréviation", "Gastro-entérite"),
    ("candidose vaginale, pertes blanches epaiss, prurit vulvaire, brulures",  "Fluconazole 150mg",   1, "abréviation", "Infection fongique"),

    # ── Sans accents (frappe rapide) ─────────────────────────────────────────
    ("eternuements continus, larmoiements, prurit nasal, nez qui coule",       "Cetirizine 10mg",     1, "sans accent",  "Allergie"),
    ("nez bouche, toux legere, gorge qui gratte, fievre 37.8",                 "Rhinadvil",           1, "sans accent",  "Rhinopharyngite"),
    ("brulures miction, urines troubles et frequentes, douleur lombaire",      "Monuril 3g",          1, "sans accent",  "Infection urinaire"),
    ("fievre 39, toux grasse, crachat purulen, difficultee respiratoire",      "Azithromycine 500mg", 1, "sans accent",  "Pneumonie"),
    ("cephalees occipitales matin, vertiges, bourdonnements oreilles",         "Amlodipine 5mg",      1, "sans accent",  "Hypertension artérielle"),
    ("mycose pied athlete, peeling interdigital, prurit, rougeur",             "Terbinafine 250mg",   1, "sans accent",  "Infection fongique"),
    ("soif intense, urines frequentes jour et nuit, fatigue chronique",        "Metformine 500mg",    1, "sans accent",  "Diabète type 2"),
    ("douleurs abdominales, nausees, vomissements, diarrhee aqueuse",          "GES 45",              1, "sans accent",  "Gastro-entérite"),
    ("cephalees pulsatiles, nausee, lumiere genante, mal de tete cote droit",  "Rizatriptan 10mg",    1, "sans accent",  "Migraine"),
    ("rhume, nez bouche, toux legere, pas fievre, fatigue moderee",            "Doliprane 1g",        1, "sans accent",  "Rhinopharyngite"),

    # ── Darija tunisien / mélange FR-AR ──────────────────────────────────────
    ("sokhna 39, 3yaya kol jism, ta3ban barsha, bardo ma3 toux",              "Doliprane 1g",        1, "darija",       "Grippe"),
    ("skr zyed, michi barsha, t3ban, vision mch zina",                         "Daonil 5mg",          1, "darija",       "Diabète type 2"),
    ("rte sa3a, dagdaga fi ras, 3yin mch zina, nausee",                        "Imigrane 50mg",       1, "darija",       "Migraine"),
    ("7assasiya lil poussiere, 3tar barsha, 3yin 7amra, ma3 rheum",            "Clarityne 10mg",      1, "darija",       "Allergie"),
    ("pipi y7reg, michi barsha, mal fi dhahr, T°38",                           "Monuril 3g",          1, "darija",       "Infection fongique"),
    ("tonsya 3alja, rte fi kdeya, sokhna sghira",                              "Bisoprolol 5mg",      1, "darija",       "Hypertension artérielle"),
    ("ishal barsha, qay7a, m3da toujourna, T°37.9",                            "Imodium 2mg",         1, "darija",       "Gastro-entérite"),
    ("sa3la ma3 balghem, sokhna 39, nafas m3assra",                            "Augmentin 1g",        1, "darija",       "Pneumonie"),

    # ── Style télégraphique (notes rapides) ──────────────────────────────────
    ("grippe, fievre 39, courbatures, toux",                                   "Zinc 15mg",           1, "télégraphique","Grippe"),
    ("allergie pollens, eternuements, yeux rouges",                            "Aerius 5mg",          1, "télégraphique","Allergie"),
    ("rhume viral 3j, nez bouche, gorge irritee",                              "Pseudoéphédrine 60mg",1, "télégraphique","Rhinopharyngite"),
    ("infection urinaire, cystite, brulures",                                  "Bactrim forte",       1, "télégraphique","Infection urinaire"),
    ("diabete T2, hyperglycemie, polyurie",                                    "Januvia 100mg",       1, "télégraphique","Diabète type 2"),
    ("migraine, aura, photophobie, nausee",                                    "Doliprane 1g",        1, "télégraphique","Migraine"),
    ("champignon ongle, couleur jaune, epaississement",                        "Lamisil 250mg",       1, "télégraphique","Infection fongique"),
    ("gastro, vomit + diarrhee, crampes",                                      "Primpéran 10mg",      1, "télégraphique","Gastro-entérite"),

    # ── Labels 0 (médicaments non pertinents) ────────────────────────────────
    ("T°39, courbatures, toux seche, grippe virale",                           "Fluconazole 150mg",   0, "faux positif", "Grippe"),
    ("glycemie 1.8, soif, urines freq",                                        "Concor 5mg",          0, "faux positif", "Diabète type 2"),
    ("allergie, urticaire, prurit",                                            "Metformine 500mg",    0, "faux positif", "Allergie"),
    ("nez bouche, rhume viral",                                                "Fosfomycine 3g",      0, "faux positif", "Rhinopharyngite"),
    ("toux grasse, fievre 39, pneumonie",                                      "Glucophage 500mg",    0, "faux positif", "Pneumonie"),
    ("TA 17/11, HTA, cephalees",                                               "Tamiflu 75mg",        0, "faux positif", "Hypertension artérielle"),
    ("migraine, aura, photophobie",                                            "Bactrim forte",       0, "faux positif", "Migraine"),
    ("diarrhee, vomissements, gastro",                                         "Bisoprolol 5mg",      0, "faux positif", "Gastro-entérite"),
    ("brulures miction, cystite",                                              "Imigrane 50mg",       0, "faux positif", "Infection urinaire"),
    ("candidose, pertes blanches, prurit",                                     "Tamiflu 75mg",        0, "faux positif", "Infection fongique"),
]

print("=" * 65)
print("OPTION C — ÉVALUATION DrBERT V2 — DONNÉES BRUITÉES")
print("=" * 65)
print(f"Device : {device}")
print(f"Exemples de test : {len(NOISY_TESTS)}")

# ── Chargement modèle ─────────────────────────────────────────────────────────
print("\n[1/3] Chargement modèle + tokenizer...")
tokenizer = PreTrainedTokenizerFast.from_pretrained(MODEL_PATH)
model = AutoModelForSequenceClassification.from_pretrained(MODEL_PATH)
model.eval()
model.to(device)
print(f"  Modèle chargé ✓ — {sum(p.numel() for p in model.parameters())/1e6:.1f}M paramètres")

# ── Inférence ─────────────────────────────────────────────────────────────────
print("\n[2/3] Inférence...")
texts   = [f"{s} [MED] {m}" for s, m, _, _, _ in NOISY_TESTS]
labels  = [l for _, _, l, _, _ in NOISY_TESTS]
categories = [c for _, _, _, c, _ in NOISY_TESTS]
pathos  = [p for _, _, _, _, p in NOISY_TESTS]

MAX_LEN = 128
encodings = tokenizer(
    texts, truncation=True, padding=True,
    max_length=MAX_LEN, return_tensors="pt"
)
encodings = {k: v.to(device) for k, v in encodings.items()}

with torch.no_grad():
    outputs = model(**encodings)
    logits  = outputs.logits.cpu()
    probas  = torch.softmax(logits, dim=1)[:, 1].numpy()
    preds   = torch.argmax(logits, dim=1).numpy()

# ── Résultats globaux ─────────────────────────────────────────────────────────
print("\n[3/3] Résultats...")
print("\n" + "=" * 65)
print("SCORES GLOBAUX (jeu de test bruité)")
print("=" * 65)
metrics = {
    "accuracy":  round(accuracy_score(labels, preds), 4),
    "precision": round(precision_score(labels, preds, zero_division=0), 4),
    "recall":    round(recall_score(labels, preds, zero_division=0), 4),
    "f1":        round(f1_score(labels, preds, zero_division=0), 4),
    "auc_roc":   round(roc_auc_score(labels, probas), 4),
}
for k, v in metrics.items():
    bar = "█" * int(v * 20)
    print(f"  {k:<12}: {v:.4f}  {bar}")

# ── Résultats par catégorie de bruit ─────────────────────────────────────────
print("\n" + "=" * 65)
print("SCORES PAR CATÉGORIE DE BRUIT")
print("=" * 65)
for cat in ["abréviation", "sans accent", "darija", "télégraphique", "faux positif"]:
    idx = [i for i, c in enumerate(categories) if c == cat]
    if not idx:
        continue
    y_true = [labels[i] for i in idx]
    y_pred = [preds[i]  for i in idx]
    y_prob = [probas[i] for i in idx]
    acc = accuracy_score(y_true, y_pred)
    f1  = f1_score(y_true, y_pred, zero_division=0) if len(set(y_true)) > 1 else accuracy_score(y_true, y_pred)
    print(f"\n  [{cat}]  n={len(idx)}")
    print(f"    accuracy : {acc:.4f}   f1 : {f1:.4f}")
    errors = [(NOISY_TESTS[i][0][:60], NOISY_TESTS[i][1], labels[i], preds[i]) for i in idx if preds[i] != labels[i]]
    if errors:
        print(f"    ✗ Erreurs ({len(errors)}) :")
        for sym, med, true, pred in errors:
            print(f"      symptoms : {sym}...")
            print(f"      méd      : {med}  |  attendu={true}  prédit={pred}")
    else:
        print("    ✓ Aucune erreur")

# ── Rapport détaillé ─────────────────────────────────────────────────────────
print("\n" + "=" * 65)
print("RAPPORT DÉTAILLÉ")
print("=" * 65)
print(classification_report(labels, preds, target_names=["Non pertinent (0)", "Pertinent (1)"]))

# ── Sauvegarde ────────────────────────────────────────────────────────────────
out = {
    "test_type": "noisy_clinical_option_c",
    "n_examples": len(NOISY_TESTS),
    "global_metrics": metrics,
    "per_category": {}
}
for cat in ["abréviation", "sans accent", "darija", "télégraphique", "faux positif"]:
    idx = [i for i, c in enumerate(categories) if c == cat]
    if idx:
        y_true = [labels[i] for i in idx]
        y_pred = [preds[i] for i in idx]
        out["per_category"][cat] = {
            "n": len(idx),
            "accuracy": round(accuracy_score(y_true, y_pred), 4),
            "errors": sum(1 for t, p in zip(y_true, y_pred) if t != p)
        }

Path("results").mkdir(exist_ok=True)
with open("results/drbert_v2_noisy_eval.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print(f"\n  Résultats sauvegardés → results/drbert_v2_noisy_eval.json")
