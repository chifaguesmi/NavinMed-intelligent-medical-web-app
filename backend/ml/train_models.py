"""
Phase 2+3 — VERSION CORRIGÉE
- Suppression Gradient Boosting (trop lent)
- Fix data leakage : symptômes seulement en entrée
- Cible : label_pertinence (0/1) — médicament adapté ou non
"""
import pandas as pd
import numpy as np
import joblib
import json
import warnings
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns

from pathlib import Path
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.ensemble import RandomForestClassifier
from sklearn.pipeline import Pipeline
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, confusion_matrix, classification_report,
    roc_auc_score, roc_curve
)
import xgboost as xgb

warnings.filterwarnings("ignore")
Path("models").mkdir(exist_ok=True)
Path("results").mkdir(exist_ok=True)

print("="*60)
print("PHASE 2+3 — NLP + ENTRAÎNEMENT (version corrigée)")
print("="*60)

# ── 1. Chargement ──────────────────────────────────────────────
print("\n[1/6] Chargement du dataset...")
df = pd.read_csv("data/medical_dataset.csv")
print(f"  {len(df)} exemples · {df['pathologie'].nunique()} pathologies")

# Feature : symptômes + médicament (sans leakage)
# Le modèle apprend : "ces symptômes + ce médicament = adapté ou non ?"
df["input_text"] = df["symptoms_text"] + " [MED] " + df["medicament"]
X = df["input_text"]
y = df["label_pertinence"]  # 0 = inadapté, 1 = adapté

print(f"  Classe 1 (adapté)   : {(y==1).sum()}")
print(f"  Classe 0 (inadapté) : {(y==0).sum()}")

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)
print(f"  Train : {len(X_train)} · Test : {len(X_test)}")


# ── 2. TF-IDF ──────────────────────────────────────────────────
print("\n[2/6] TF-IDF vectorisation...")
tfidf = TfidfVectorizer(
    max_features=5000,
    ngram_range=(1, 2),
    sublinear_tf=True,
    min_df=2,
    strip_accents=None,
)
X_train_tfidf = tfidf.fit_transform(X_train)
X_test_tfidf  = tfidf.transform(X_test)
print(f"  Matrice : {X_train_tfidf.shape[0]} × {X_train_tfidf.shape[1]}")
joblib.dump(tfidf, "models/tfidf_vectorizer.pkl")


# ── 3. Random Forest ───────────────────────────────────────────
print("\n[3/6] Random Forest (baseline)...")
rf_pipeline = Pipeline([
    ("tfidf", TfidfVectorizer(
        max_features=5000, ngram_range=(1, 2),
        sublinear_tf=True, min_df=2, strip_accents=None
    )),
    ("clf", RandomForestClassifier(
        n_estimators=100,
        max_depth=15,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1
    ))
])
rf_pipeline.fit(X_train, y_train)
y_pred_rf    = rf_pipeline.predict(X_test)
y_proba_rf   = rf_pipeline.predict_proba(X_test)[:, 1]

rf_metrics = {
    "model":     "Random Forest",
    "accuracy":  round(accuracy_score(y_test, y_pred_rf), 4),
    "precision": round(precision_score(y_test, y_pred_rf, zero_division=0), 4),
    "recall":    round(recall_score(y_test, y_pred_rf, zero_division=0), 4),
    "f1":        round(f1_score(y_test, y_pred_rf, zero_division=0), 4),
    "auc_roc":   round(roc_auc_score(y_test, y_proba_rf), 4),
}

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
cv_scores = cross_val_score(rf_pipeline, X, y, cv=cv, scoring="f1", n_jobs=-1)
rf_metrics["cv_mean"] = round(cv_scores.mean(), 4)
rf_metrics["cv_std"]  = round(cv_scores.std(), 4)
print(f"  Accuracy:{rf_metrics['accuracy']} F1:{rf_metrics['f1']} AUC:{rf_metrics['auc_roc']} CV:{rf_metrics['cv_mean']}±{rf_metrics['cv_std']}")
joblib.dump(rf_pipeline, "models/random_forest.pkl")


# ── 4. XGBoost ─────────────────────────────────────────────────
print("\n[4/6] XGBoost (modèle principal)...")
xgb_model = xgb.XGBClassifier(
    n_estimators=200,
    max_depth=6,
    learning_rate=0.1,
    subsample=0.8,
    colsample_bytree=0.8,
    eval_metric="logloss",
    use_label_encoder=False,
    random_state=42,
    n_jobs=-1,
)
xgb_model.fit(
    X_train_tfidf, y_train,
    eval_set=[(X_test_tfidf, y_test)],
    verbose=False
)
y_pred_xgb  = xgb_model.predict(X_test_tfidf)
y_proba_xgb = xgb_model.predict_proba(X_test_tfidf)[:, 1]

xgb_metrics = {
    "model":     "XGBoost",
    "accuracy":  round(accuracy_score(y_test, y_pred_xgb), 4),
    "precision": round(precision_score(y_test, y_pred_xgb, zero_division=0), 4),
    "recall":    round(recall_score(y_test, y_pred_xgb, zero_division=0), 4),
    "f1":        round(f1_score(y_test, y_pred_xgb, zero_division=0), 4),
    "auc_roc":   round(roc_auc_score(y_test, y_proba_xgb), 4),
}
print(f"  Accuracy:{xgb_metrics['accuracy']} F1:{xgb_metrics['f1']} AUC:{xgb_metrics['auc_roc']}")
joblib.dump(xgb_model, "models/xgboost_model.pkl")
joblib.dump(tfidf,     "models/tfidf_vectorizer.pkl")

# ── Modèle 3 — Logistic Regression (rapide + interprétable) ───
print("\n[4.5/6] Modèle 3 — Logistic Regression...")
from sklearn.linear_model import LogisticRegression

lr_model = LogisticRegression(
    C=1.0,
    max_iter=1000,
    class_weight="balanced",
    random_state=42,
    n_jobs=-1,
    solver="lbfgs"
)
lr_model.fit(X_train_tfidf, y_train)
y_pred_lr  = lr_model.predict(X_test_tfidf)
y_proba_lr = lr_model.predict_proba(X_test_tfidf)[:, 1]

lr_metrics = {
    "model":     "Logistic Regression",
    "accuracy":  round(accuracy_score(y_test, y_pred_lr), 4),
    "precision": round(precision_score(y_test, y_pred_lr, zero_division=0), 4),
    "recall":    round(recall_score(y_test, y_pred_lr, zero_division=0), 4),
    "f1":        round(f1_score(y_test, y_pred_lr, zero_division=0), 4),
    "auc_roc":   round(roc_auc_score(y_test, y_proba_lr), 4),
}
print(f"  Accuracy:{lr_metrics['accuracy']} F1:{lr_metrics['f1']} AUC:{lr_metrics['auc_roc']}")
joblib.dump(lr_model, "models/logistic_regression.pkl")
# ── 5. Visualisations ──────────────────────────────────────────
print("\n[5/6] Génération des visualisations...")

all_metrics = [rf_metrics, xgb_metrics, lr_metrics]
with open("results/metrics.json", "w", encoding="utf-8") as f:
    json.dump(all_metrics, f, indent=2, ensure_ascii=False)
pd.DataFrame(all_metrics).to_csv("results/model_comparison.csv", index=False)

# Graphe 1 — Comparaison métriques
fig, ax = plt.subplots(figsize=(11, 5))
cols_plot  = ["accuracy", "precision", "recall", "f1", "auc_roc"]
labels_fr  = ["Accuracy", "Precision", "Recall", "F1-Score", "AUC-ROC"]
x     = np.arange(len(cols_plot))
width = 0.32
colors = ["#4f46e5", "#06b6d4"]

for i, (m, color) in enumerate(zip(all_metrics, colors)):
    vals = [m[c] for c in cols_plot]
    bars = ax.bar(x + i * width, vals, width, label=m["model"],
                  color=color, alpha=0.88, edgecolor="white")
    for bar, val in zip(bars, vals):
        ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.005,
                f"{val:.3f}", ha="center", va="bottom", fontsize=8, fontweight="bold")

ax.set_ylabel("Score", fontsize=12)
ax.set_title("Comparaison RF vs XGBoost — NavinMed CDSS", fontsize=13, fontweight="bold")
ax.set_xticks(x + width/2)
ax.set_xticklabels(labels_fr, fontsize=10)
ax.legend(fontsize=10)
ax.set_ylim(0, 1.15)
ax.yaxis.grid(True, alpha=0.3, linestyle="--")
ax.set_axisbelow(True)
ax.spines[["top","right"]].set_visible(False)
plt.tight_layout()
plt.savefig("results/model_comparison.png", dpi=150, bbox_inches="tight")
plt.close()
print("  model_comparison.png ✓")

# Graphe 2 — Matrice de confusion XGBoost
fig, axes = plt.subplots(1, 2, figsize=(12, 5))
for ax, (pred, proba, name, color) in zip(axes, [
    (y_pred_rf,  y_proba_rf,  "Random Forest", "Blues"),
    (y_pred_xgb, y_proba_xgb, "XGBoost",       "Greens"),
]):
    cm = confusion_matrix(y_test, pred)
    sns.heatmap(cm, annot=True, fmt="d", cmap=color, ax=ax,
                xticklabels=["Inadapté","Adapté"],
                yticklabels=["Inadapté","Adapté"],
                linewidths=0.5, annot_kws={"size":13})
    ax.set_title(f"Matrice de confusion — {name}", fontsize=11, fontweight="bold")
    ax.set_xlabel("Prédiction", fontsize=10)
    ax.set_ylabel("Réalité", fontsize=10)
plt.tight_layout()
plt.savefig("results/confusion_matrix.png", dpi=150, bbox_inches="tight")
plt.close()
print("  confusion_matrix.png ✓")

# Graphe 3 — Courbes ROC
fig, ax = plt.subplots(figsize=(7, 6))
for proba, name, color in [
    (y_proba_rf,  "Random Forest", "#4f46e5"),
    (y_proba_xgb, "XGBoost",       "#06b6d4"),
   (y_proba_lr, "Logistic Regression", "#f59e0b"),
]:
    fpr, tpr, _ = roc_curve(y_test, proba)
    auc = roc_auc_score(y_test, proba)
    ax.plot(fpr, tpr, label=f"{name} (AUC = {auc:.4f})", linewidth=2, color=color)
ax.plot([0,1],[0,1], "k--", linewidth=1, alpha=0.5, label="Aléatoire (AUC = 0.5)")
ax.set_xlabel("Taux de faux positifs", fontsize=11)
ax.set_ylabel("Taux de vrais positifs", fontsize=11)
ax.set_title("Courbes ROC — NavinMed CDSS", fontsize=12, fontweight="bold")
ax.legend(fontsize=10)
ax.spines[["top","right"]].set_visible(False)
plt.tight_layout()
plt.savefig("results/roc_curves.png", dpi=150, bbox_inches="tight")
plt.close()
print("  roc_curves.png ✓")

# Graphe 4 — Cross-validation
fig, ax = plt.subplots(figsize=(8, 4))
folds = [f"Fold {i+1}" for i in range(5)]
ax.bar(folds, cv_scores, color="#4f46e5", alpha=0.85, edgecolor="white")
ax.axhline(rf_metrics["cv_mean"], color="#e11d48", linewidth=1.5,
           linestyle="--", label=f"Moyenne : {rf_metrics['cv_mean']:.4f}")
for i, v in enumerate(cv_scores):
    ax.text(i, v + 0.003, f"{v:.4f}", ha="center", fontsize=9, fontweight="bold")
ax.set_ylabel("F1-Score", fontsize=11)
ax.set_title("Cross-Validation 5-Fold — Random Forest", fontsize=12, fontweight="bold")
ax.legend(fontsize=10)
ax.set_ylim(0.5, 1.05)
ax.spines[["top","right"]].set_visible(False)
plt.tight_layout()
plt.savefig("results/cross_validation.png", dpi=150, bbox_inches="tight")
plt.close()
print("  cross_validation.png ✓")


# ── 6. SHAP ────────────────────────────────────────────────────
print("\n[6/6] SHAP Explainability...")
try:
    import shap
    explainer   = shap.TreeExplainer(xgb_model)
    shap_values = explainer.shap_values(X_test_tfidf[:150])
    feature_names = tfidf.get_feature_names_out()

    shap_arr = shap_values[1] if isinstance(shap_values, list) else shap_values
    plt.figure(figsize=(11, 7))
    shap.summary_plot(shap_arr, X_test_tfidf[:150],
                      feature_names=feature_names,
                      max_display=20, show=False, plot_type="bar")
    plt.title("SHAP — Top 20 features influentes (XGBoost)", fontsize=12, fontweight="bold")
    plt.tight_layout()
    plt.savefig("results/shap_summary.png", dpi=150, bbox_inches="tight")
    plt.close()
    print("  shap_summary.png ✓")
except Exception as e:
    print(f"  SHAP skippé : {e}")


# ── Rapport final ───────────────────────────────────────────────
best = max(all_metrics, key=lambda m: m["f1"])
print("\n" + "="*60)
print("RAPPORT FINAL")
print("="*60)
print(f"{'Modèle':<20} {'Accuracy':>9} {'F1':>8} {'AUC-ROC':>9}")
print("-"*50)
for m in all_metrics:
    marker = " ← meilleur" if m["model"] == best["model"] else ""
    print(f"{m['model']:<20} {m['accuracy']:>9} {m['f1']:>8} {m['auc_roc']:>9}{marker}")
print("="*60)
print(f"\nCV Random Forest : {rf_metrics['cv_mean']} ± {rf_metrics['cv_std']}")
print(f"\nFichiers générés dans results/ :")
print("  model_comparison.png · confusion_matrix.png")
print("  roc_curves.png · cross_validation.png · shap_summary.png")
print("\nPhase 2+3 terminée ✅")