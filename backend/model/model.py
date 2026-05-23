import pandas as pd
import joblib
import os
import numpy as np

from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score

# =========================
# PATHS
# =========================
BASE_DIR = os.path.dirname(__file__)

# =========================
# LOAD DATASETS
# =========================
df            = pd.read_csv(os.path.join(BASE_DIR, "dataset.csv"))
df_desc       = pd.read_csv(os.path.join(BASE_DIR, "symptom_Description.csv"))
df_precaution = pd.read_csv(os.path.join(BASE_DIR, "symptom_precaution.csv"))
df_severity   = pd.read_csv(os.path.join(BASE_DIR, "Symptom-severity.csv"))

print(f"✅ Dataset chargé : {len(df)} lignes, {df['Disease'].nunique()} maladies")

# =========================
# NETTOYAGE
# =========================
df = df.fillna("")

# Fusionner Symptom_1 ... Symptom_17 en une seule phrase
symptom_cols = [c for c in df.columns if c.startswith("Symptom_")]

def merge_symptoms(row):
    symptoms = [
        str(row[col]).strip().lower().replace("_", " ")
        for col in symptom_cols
        if str(row[col]).strip() != ""
    ]
    return " ".join(symptoms)

df["symptoms_text"] = df.apply(merge_symptoms, axis=1)
df["Disease"]       = df["Disease"].str.strip()

# =========================
# FEATURES & TARGET
# =========================
X_raw = df["symptoms_text"]
y     = df["Disease"]

# =========================
# VECTORISATION TF-IDF
# =========================
vectorizer = TfidfVectorizer(
    max_features=5000,
    ngram_range=(1, 2),
    sublinear_tf=True
)
X = vectorizer.fit_transform(X_raw)

# =========================
# TRAIN / TEST SPLIT
# =========================
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

# =========================
# MODÈLE — Random Forest
# =========================
model = RandomForestClassifier(
    n_estimators=200,
    max_depth=None,
    min_samples_split=2,
    random_state=42,
    n_jobs=-1
)
model.fit(X_train, y_train)

# =========================
# ÉVALUATION
# =========================
y_pred   = model.predict(X_test)
accuracy = accuracy_score(y_test, y_pred)
print(f"✅ Accuracy : {accuracy:.4f} ({accuracy*100:.1f}%)")

# =========================
# CONSTRUCTION disease_info
# =========================
df_desc.columns       = df_desc.columns.str.strip()
df_precaution.columns = df_precaution.columns.str.strip()

disease_info = {}
for disease in df["Disease"].unique():
    # Description
    desc_row    = df_desc[df_desc["Disease"].str.strip() == disease]
    description = desc_row["Description"].values[0] if len(desc_row) > 0 else "N/A"

    # Précautions
    prec_row = df_precaution[df_precaution["Disease"].str.strip() == disease]
    if len(prec_row) > 0:
        precautions = [
            str(prec_row.iloc[0].get(f"Precaution_{i}", "")).strip()
            for i in range(1, 5)
            if str(prec_row.iloc[0].get(f"Precaution_{i}", "")).strip() != ""
        ]
    else:
        precautions = []

    disease_info[disease] = {
        "description": description,
        "precautions": precautions,
    }

# =========================
# SAVE
# =========================
joblib.dump(model,        os.path.join(BASE_DIR, "model.pkl"))
joblib.dump(vectorizer,   os.path.join(BASE_DIR, "vectorizer.pkl"))
joblib.dump(disease_info, os.path.join(BASE_DIR, "disease_info.pkl"))

print("✅ model.pkl        sauvegardé")
print("✅ vectorizer.pkl   sauvegardé")
print("✅ disease_info.pkl sauvegardé")
print(f"✅ {len(disease_info)} maladies indexées")