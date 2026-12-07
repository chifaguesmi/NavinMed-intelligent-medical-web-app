"""
Phase 1 — Construction du dataset médical complet
Combine :
  - Kaggle Disease-Symptom dataset (symptômes → maladies)
  - Table manuelle pathologie → médicaments recommandés
  - Génération d'exemples négatifs (médicaments inadaptés)
Output : backend/ml/data/medical_dataset.csv
"""
import pandas as pd
import numpy as np
from pathlib import Path

DATA_DIR = Path("data")
Path("models").mkdir(exist_ok=True)
Path("results").mkdir(exist_ok=True)


# ── Table pathologie → médicaments (construite manuellement) ──────────────────
PATHOLOGIE_MEDICAMENTS = {
    "Pneumonia":               ["Amoxicilline 500mg", "Azithromycine 500mg", "Lévofloxacine 500mg"],
    "Bronchial Asthma":        ["Salbutamol 100mcg", "Budésonide 200mcg", "Prednisolone 20mg"],
    "Hypertension":            ["Amlodipine 5mg", "Ramipril 5mg", "Losartan 50mg"],
    "Diabetes":                ["Metformine 500mg", "Glibenclamide 5mg", "Insuline NPH"],
    "Urinary tract infection": ["Ciprofloxacine 500mg", "Nitrofurantoïne 100mg", "Triméthoprime 200mg"],
    "Gastroenteritis":         ["Métoclopramide 10mg", "Lopéramide 2mg", "SRO sachet"],
    "Migraine":                ["Sumatriptan 50mg", "Ibuprofène 400mg", "Paracétamol 1g"],
    "Common Cold":             ["Paracétamol 500mg", "Pseudoéphédrine 60mg", "Loratadine 10mg"],
    "Typhoid":                 ["Ciprofloxacine 500mg", "Azithromycine 500mg", "Ceftriaxone 1g"],
    "Malaria":                 ["Artéméther 20mg", "Quinine 600mg", "Chloroquine 250mg"],
    "Chicken pox":             ["Acyclovir 800mg", "Chlorphéniramine 4mg", "Paracétamol 500mg"],
    "Heart attack":            ["Aspirine 300mg", "Clopidogrel 75mg", "Nitroglycérine 0.5mg"],
    "Arthritis":               ["Ibuprofène 400mg", "Naproxène 500mg", "Hydroxychloroquine 200mg"],
    "Dengue":                  ["Paracétamol 500mg", "Solutés IV NaCl 0.9%", "Vitamine C 1g"],
    "Hepatitis B":             ["Ténofovir 300mg", "Entécavir 0.5mg", "Lamivudine 100mg"],
    "Jaundice":                ["Ursodiol 300mg", "Vitamine K 10mg", "Lactulose 15ml"],
    "Tuberculosis":            ["Rifampicine 600mg", "Isoniazide 300mg", "Pyrazinamide 1.5g"],
    "Fungal infection":        ["Fluconazole 150mg", "Kétoconazole 200mg", "Clotrimazole crème"],
    "Allergy":                 ["Cétirizine 10mg", "Loratadine 10mg", "Prednisolone 20mg"],
    "GERD":                    ["Oméprazole 20mg", "Ésoméprazole 40mg", "Pantoprazole 40mg"],
}

# ── Contre-indications par médicament ─────────────────────────────────────────
CONTRE_INDICATIONS = {
    "Amoxicilline 500mg":    ["allergie pénicilline", "allergie bêtalactamines"],
    "Ibuprofène 400mg":      ["insuffisance rénale", "ulcère gastrique", "grossesse T3"],
    "Ciprofloxacine 500mg":  ["épilepsie", "grossesse", "enfant < 18 ans"],
    "Metformine 500mg":      ["insuffisance rénale sévère", "insuffisance hépatique", "alcoolisme"],
    "Aspirine 300mg":        ["ulcère gastrique", "allergie salicylés", "enfant < 16 ans"],
    "Prednisolone 20mg":     ["infection active", "diabète non contrôlé", "ostéoporose sévère"],
    "Chloroquine 250mg":     ["rétinopathie", "épilepsie", "psoriasis"],
    "Rifampicine 600mg":     ["insuffisance hépatique sévère", "grossesse T1"],
}

def load_kaggle_dataset() -> pd.DataFrame:
    """Charge et nettoie le dataset Kaggle."""
    df = pd.read_csv(DATA_DIR / "dataset.csv")
    
    # Colonnes symptômes
    symptom_cols = [c for c in df.columns if "Symptom" in c]
    
    # Concatène tous les symptômes en une phrase
    def build_symptoms_text(row):
        symptoms = [
            str(s).strip().lower().replace("_", " ")
            for s in row[symptom_cols]
            if str(s).strip() not in ["nan", ""]
        ]
        return ", ".join(symptoms)
    
    df["symptoms_text"] = df.apply(build_symptoms_text, axis=1)
    df = df[["Disease", "symptoms_text"]].rename(columns={"Disease": "pathologie"})
    df = df[df["symptoms_text"].str.len() > 5].reset_index(drop=True)
    
    print(f"  Dataset Kaggle : {len(df)} lignes, {df['pathologie'].nunique()} pathologies")
    return df


def load_severity() -> dict:
    """Charge les sévérités des symptômes."""
    try:
        sev_df = pd.read_csv(DATA_DIR / "symptom_severity.csv")
        sev_df.columns = sev_df.columns.str.strip()
        return dict(zip(
            sev_df.iloc[:, 0].str.strip().str.lower().str.replace("_", " "),
            sev_df.iloc[:, 1]
        ))
    except Exception:
        return {}


def compute_severity_score(symptoms_text: str, severity_map: dict) -> float:
    """Score de sévérité moyen basé sur les symptômes."""
    words = symptoms_text.split(", ")
    scores = [severity_map.get(w, 3) for w in words]
    return round(np.mean(scores), 2) if scores else 3.0


def build_complete_dataset() -> pd.DataFrame:
    """
    Construit le dataset d'entraînement complet.
    Chaque ligne = (symptoms_text, pathologie, medicament, label)
    label = 1 si médicament adapté, 0 si inadapté
    """
    print("Chargement du dataset Kaggle...")
    kaggle_df = load_kaggle_dataset()

    print("Chargement des sévérités...")
    severity_map = load_severity()

    rows = []
    all_meds = [m for meds in PATHOLOGIE_MEDICAMENTS.values() for m in meds]

    print("Construction des exemples positifs et négatifs...")
    for _, row in kaggle_df.iterrows():
        pathologie   = row["pathologie"]
        symptoms     = row["symptoms_text"]
        severity     = compute_severity_score(symptoms, severity_map)
        meds_adaptes = PATHOLOGIE_MEDICAMENTS.get(pathologie, ["Paracétamol 500mg"])

        # ── Exemples POSITIFS (médicament adapté) ──
        for med in meds_adaptes:
            contre_ind = CONTRE_INDICATIONS.get(med, [])
            rows.append({
                "symptoms_text":      symptoms,
                "pathologie":         pathologie,
                "medicament":         med,
                "severity_score":     severity,
                "contre_indications": "|".join(contre_ind),
                "label_pertinence":   1,
                "label_type":         "positif"
            })

        # ── Exemples NÉGATIFS (médicament inadapté) ──
        meds_inadaptes = [m for m in all_meds if m not in meds_adaptes]
        neg_sample = np.random.choice(
            meds_inadaptes,
            size=min(2, len(meds_inadaptes)),
            replace=False
        )
        for med in neg_sample:
            rows.append({
                "symptoms_text":      symptoms,
                "pathologie":         pathologie,
                "medicament":         med,
                "severity_score":     severity,
                "contre_indications": "",
                "label_pertinence":   0,
                "label_type":         "négatif"
            })

    df = pd.DataFrame(rows)

    # Statistiques
    print(f"\n  Exemples positifs  : {(df['label_pertinence'] == 1).sum()}")
    print(f"  Exemples négatifs  : {(df['label_pertinence'] == 0).sum()}")
    print(f"  Total              : {len(df)}")
    print(f"  Pathologies        : {df['pathologie'].nunique()}")
    print(f"  Médicaments        : {df['medicament'].nunique()}")

    # Sauvegarde
    output_path = DATA_DIR / "medical_dataset.csv"
    df.to_csv(output_path, index=False)
    print(f"\n  Dataset sauvegardé : {output_path}")

    return df


def generate_stats_report(df: pd.DataFrame):
    """Génère un rapport statistique du dataset."""
    print("\n" + "="*55)
    print("RAPPORT STATISTIQUE DU DATASET")
    print("="*55)

    print("\nDistribution par pathologie (top 10) :")
    top = df.groupby("pathologie")["label_pertinence"].sum().sort_values(ascending=False).head(10)
    for path, count in top.items():
        bar = "█" * int(count / 5)
        print(f"  {path:30} {bar} ({count})")

    print("\nDistribution label :")
    dist = df["label_pertinence"].value_counts()
    print(f"  Adapté    (1) : {dist.get(1, 0)}")
    print(f"  Inadapté  (0) : {dist.get(0, 0)}")
    ratio = dist.get(1, 0) / max(dist.get(0, 1), 1)
    print(f"  Ratio pos/neg : {ratio:.2f}")

    print("\nTop 10 médicaments les plus représentés :")
    top_meds = df[df["label_pertinence"] == 1]["medicament"].value_counts().head(10)
    for med, count in top_meds.items():
        print(f"  {med:35} {count}")

    print(f"\nSévérité moyenne des symptômes : {df['severity_score'].mean():.2f} / 7")
    print("="*55)


if __name__ == "__main__":
    print("="*55)
    print("PHASE 1 — CONSTRUCTION DU DATASET MÉDICAL")
    print("="*55)
    
    df = build_complete_dataset()
    generate_stats_report(df)
    
    print("\nPhase 1 terminée. Lance maintenant : python train_models.py")