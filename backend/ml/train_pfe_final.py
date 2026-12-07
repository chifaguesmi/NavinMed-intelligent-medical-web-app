"""
NavinMed CDSS — PFE Final
Comparaison : Logistic Regression | Random Forest | XGBoost | DrBERT
================================================================
CORRECTION DATA LEAKAGE :
  - Split par symptoms_text (test = descriptions jamais vues en train)
  - Tous les modeles entraînes sur le MEME split (960 / 240)
  - DrBERT fine-tune depuis zero sur le split correct
  - Evaluation uniquement sur jeu de test
================================================================
"""
import sys
sys.stdout.reconfigure(encoding="utf-8")

import pandas as pd
import numpy as np
import joblib
import json
import torch
import warnings
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
from pathlib import Path
from sklearn.model_selection import train_test_split as sk_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.utils.class_weight import compute_class_weight
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, confusion_matrix, roc_auc_score, roc_curve,
)
import xgboost as xgb
from torch import nn
from torch.utils.data import Dataset, DataLoader
from transformers import (
    AutoModelForSequenceClassification,
    PreTrainedTokenizerFast,
    TrainingArguments,
    Trainer,
    EarlyStoppingCallback,
)

warnings.filterwarnings("ignore")
Path("models").mkdir(exist_ok=True)
Path("results").mkdir(exist_ok=True)

RANDOM_STATE = 42
DRBERT_BASE  = "Dr-BERT/DrBERT-7GB"   # modele de base (deja telecharge)
DRBERT_OUT   = "models/drbert_pfe_final"
THRESHOLD    = 0.65

np.random.seed(RANDOM_STATE)
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

print("=" * 65)
print("NavinMed CDSS — PFE Final — Split sans contamination")
print("=" * 65)
print(f"Device : {device}\n")

# ─────────────────────────────────────────────────────────────────
# 1. Chargement & nettoyage
# ─────────────────────────────────────────────────────────────────
print("[1/8] Chargement du dataset V3...")
df = pd.read_csv("data/medical_dataset_fr_v3.csv")
df = df.drop_duplicates(subset=["symptoms_text", "medicament", "label_pertinence"])
df["input_text"] = df["symptoms_text"].str.strip() + " [MED] " + df["medicament"].str.strip()

print(f"  {len(df)} exemples . {df['pathologie'].nunique()} pathologies . {df['medicament'].nunique()} medicaments")
print(f"  Label 1 : {(df['label_pertinence']==1).sum()}  |  Label 0 : {(df['label_pertinence']==0).sum()}")

# ─────────────────────────────────────────────────────────────────
# 2. Split par symptoms_text (anti-leakage)
# ─────────────────────────────────────────────────────────────────
print("\n[2/8] Split par symptoms_text (test = formulations jamais vues)...")
unique_syms = df[["symptoms_text", "pathologie"]].drop_duplicates().copy()

test_syms, train_syms = [], []
for patho in sorted(unique_syms["pathologie"].unique()):
    syms = unique_syms[unique_syms["pathologie"] == patho]["symptoms_text"].tolist()
    np.random.shuffle(syms)
    test_syms.extend(syms[:3])      # 3 descriptions pour test
    train_syms.extend(syms[3:])     # 12 descriptions pour train

df_train = df[df["symptoms_text"].isin(set(train_syms))].copy()
df_test  = df[df["symptoms_text"].isin(set(test_syms))].copy()

overlap = set(df_train["symptoms_text"]) & set(df_test["symptoms_text"])
assert len(overlap) == 0, f"LEAKAGE : {len(overlap)} descriptions communes !"
print(f"  OK : aucun overlap symptoms_text train / test")
print(f"  Train : {len(df_train)} ex. ({len(train_syms)} descriptions uniques)")
print(f"  Test  : {len(df_test)} ex. ({len(test_syms)} descriptions uniques)")

X_train = df_train["input_text"].values
y_train = df_train["label_pertinence"].values
X_test  = df_test["input_text"].values
y_test  = df_test["label_pertinence"].values

# ─────────────────────────────────────────────────────────────────
# 3. TF-IDF
# ─────────────────────────────────────────────────────────────────
print("\n[3/8] TF-IDF vectorisation...")
tfidf = TfidfVectorizer(max_features=3000, ngram_range=(1, 2), sublinear_tf=True, min_df=2)
X_train_tfidf = tfidf.fit_transform(X_train)
X_test_tfidf  = tfidf.transform(X_test)
joblib.dump(tfidf, "models/tfidf_vectorizer.pkl")
print(f"  Matrice train : {X_train_tfidf.shape}")

# ─────────────────────────────────────────────────────────────────
# 4. Logistic Regression
# ─────────────────────────────────────────────────────────────────
print("\n[4/8] Logistic Regression...")
lr_model = LogisticRegression(C=0.5, max_iter=1000, class_weight="balanced",
                               random_state=RANDOM_STATE, solver="lbfgs")
lr_model.fit(X_train_tfidf, y_train)
y_pred_lr  = lr_model.predict(X_test_tfidf)
y_proba_lr = lr_model.predict_proba(X_test_tfidf)[:, 1]
joblib.dump(lr_model, "models/logistic_regression.pkl")
lr_metrics = {
    "model":     "Logistic Regression",
    "accuracy":  round(accuracy_score(y_test, y_pred_lr), 4),
    "precision": round(precision_score(y_test, y_pred_lr, zero_division=0), 4),
    "recall":    round(recall_score(y_test, y_pred_lr, zero_division=0), 4),
    "f1":        round(f1_score(y_test, y_pred_lr, zero_division=0), 4),
    "auc_roc":   round(roc_auc_score(y_test, y_proba_lr), 4),
}
print(f"  Accuracy:{lr_metrics['accuracy']}  F1:{lr_metrics['f1']}  AUC:{lr_metrics['auc_roc']}")

# ─────────────────────────────────────────────────────────────────
# 5. Random Forest
# ─────────────────────────────────────────────────────────────────
print("\n[5/8] Random Forest...")
rf_model = RandomForestClassifier(n_estimators=100, max_depth=10,
                                   class_weight="balanced",
                                   random_state=RANDOM_STATE, n_jobs=-1)
rf_model.fit(X_train_tfidf, y_train)
y_pred_rf  = rf_model.predict(X_test_tfidf)
y_proba_rf = rf_model.predict_proba(X_test_tfidf)[:, 1]
joblib.dump(rf_model, "models/random_forest.pkl")
rf_metrics = {
    "model":     "Random Forest",
    "accuracy":  round(accuracy_score(y_test, y_pred_rf), 4),
    "precision": round(precision_score(y_test, y_pred_rf, zero_division=0), 4),
    "recall":    round(recall_score(y_test, y_pred_rf, zero_division=0), 4),
    "f1":        round(f1_score(y_test, y_pred_rf, zero_division=0), 4),
    "auc_roc":   round(roc_auc_score(y_test, y_proba_rf), 4),
}
print(f"  Accuracy:{rf_metrics['accuracy']}  F1:{rf_metrics['f1']}  AUC:{rf_metrics['auc_roc']}")

# ─────────────────────────────────────────────────────────────────
# 6. XGBoost
# ─────────────────────────────────────────────────────────────────
print("\n[6/8] XGBoost...")
xgb_model = xgb.XGBClassifier(
    n_estimators=100, max_depth=4, learning_rate=0.1,
    subsample=0.8, colsample_bytree=0.8, eval_metric="logloss",
    random_state=RANDOM_STATE, n_jobs=-1,
)
xgb_model.fit(X_train_tfidf, y_train, verbose=False)
y_pred_xgb  = xgb_model.predict(X_test_tfidf)
y_proba_xgb = xgb_model.predict_proba(X_test_tfidf)[:, 1]
joblib.dump(xgb_model, "models/xgboost_model.pkl")
joblib.dump(tfidf,     "models/tfidf_vectorizer.pkl")
xgb_metrics = {
    "model":     "XGBoost",
    "accuracy":  round(accuracy_score(y_test, y_pred_xgb), 4),
    "precision": round(precision_score(y_test, y_pred_xgb, zero_division=0), 4),
    "recall":    round(recall_score(y_test, y_pred_xgb, zero_division=0), 4),
    "f1":        round(f1_score(y_test, y_pred_xgb, zero_division=0), 4),
    "auc_roc":   round(roc_auc_score(y_test, y_proba_xgb), 4),
}
print(f"  Accuracy:{xgb_metrics['accuracy']}  F1:{xgb_metrics['f1']}  AUC:{xgb_metrics['auc_roc']}")

# ─────────────────────────────────────────────────────────────────
# 7. DrBERT — fine-tuning sur le MEME split correct
# ─────────────────────────────────────────────────────────────────
print("\n[7/8] DrBERT — fine-tuning correct (meme partition que LR/RF/XGB)...")
print(f"  Base : {DRBERT_BASE}")


class DrBERTDataset(Dataset):
    def __init__(self, texts, labels, tok):
        self.enc    = tok(list(texts), truncation=True, padding=True,
                         max_length=128, return_tensors="pt")
        self.labels = torch.tensor(list(labels), dtype=torch.long)
    def __len__(self):  return len(self.labels)
    def __getitem__(self, idx):
        return {
            "input_ids":      self.enc["input_ids"][idx],
            "attention_mask": self.enc["attention_mask"][idx],
            "labels":         self.labels[idx],
        }


# Tokenizer
drbert_tok = PreTrainedTokenizerFast.from_pretrained(DRBERT_BASE)

# Sous-split validation (10% du train)
X_tr, X_val, y_tr, y_val = sk_split(
    X_train, y_train, test_size=0.1, random_state=RANDOM_STATE, stratify=y_train
)
print(f"  Fine-tuning set : {len(X_tr)} train | {len(X_val)} val | {len(X_test)} test")

train_ds = DrBERTDataset(X_tr,    y_tr,    drbert_tok)
val_ds   = DrBERTDataset(X_val,   y_val,   drbert_tok)
test_ds  = DrBERTDataset(X_test,  y_test,  drbert_tok)

# Poids de classe
cw = compute_class_weight("balanced", classes=np.array([0, 1]), y=y_train)
cw_tensor = torch.tensor(cw, dtype=torch.float32).to(device)
print(f"  Class weights : 0={cw[0]:.3f}  1={cw[1]:.3f}")

# Modele (depuis la base pre-entraînee)
drbert_model = AutoModelForSequenceClassification.from_pretrained(DRBERT_BASE, num_labels=2)
drbert_model = drbert_model.to(device)
n_params = sum(p.numel() for p in drbert_model.parameters()) / 1e6
print(f"  Modele charge — {n_params:.1f}M parametres")


class WTrainer(Trainer):
    def compute_loss(self, model, inputs, return_outputs=False, **kwargs):
        labels  = inputs.pop("labels")
        outputs = model(**inputs)
        loss    = nn.CrossEntropyLoss(weight=cw_tensor)(outputs.logits, labels)
        return (loss, outputs) if return_outputs else loss


def _metrics(eval_pred):
    logits, labels = eval_pred
    preds  = np.argmax(logits, axis=1)
    probas = torch.softmax(torch.tensor(logits, dtype=torch.float32), dim=1)[:, 1].numpy()
    return {
        "accuracy": round(accuracy_score(labels, preds), 4),
        "f1":       round(f1_score(labels, preds, zero_division=0), 4),
        "auc_roc":  round(roc_auc_score(labels, probas), 4),
    }


ft_args = TrainingArguments(
    output_dir                  = "models/drbert_pfe_checkpoints",
    num_train_epochs            = 4,
    per_device_train_batch_size = 16,
    per_device_eval_batch_size  = 32,
    warmup_steps                = 30,
    weight_decay                = 0.01,
    learning_rate               = 2e-5,
    eval_strategy               = "epoch",
    save_strategy               = "epoch",
    load_best_model_at_end      = True,
    metric_for_best_model       = "f1",
    logging_steps               = 15,
    fp16                        = torch.cuda.is_available(),
    dataloader_num_workers      = 0,
    report_to                   = "none",
    save_total_limit            = 1,
)

trainer = WTrainer(
    model           = drbert_model,
    args            = ft_args,
    train_dataset   = train_ds,
    eval_dataset    = val_ds,
    compute_metrics = _metrics,
    callbacks       = [EarlyStoppingCallback(early_stopping_patience=2)],
)

print("  Debut fine-tuning...")
trainer.train()

# Sauvegarde du modele final PFE
drbert_model.save_pretrained(DRBERT_OUT)
drbert_tok.save_pretrained(DRBERT_OUT)
with open(f"{DRBERT_OUT}/threshold.json", "w") as _f:
    json.dump({"threshold": THRESHOLD}, _f)
print(f"  Modele PFE sauvegarde dans {DRBERT_OUT}")

# Evaluation
drbert_model.eval()
test_loader = DataLoader(test_ds, batch_size=32, shuffle=False)
all_logits = []
with torch.no_grad():
    for batch in test_loader:
        out = drbert_model(
            input_ids      = batch["input_ids"].to(device),
            attention_mask = batch["attention_mask"].to(device),
        )
        all_logits.append(out.logits.cpu())

all_logits     = torch.cat(all_logits, dim=0)
y_proba_drbert = torch.softmax(all_logits, dim=1)[:, 1].numpy()
y_pred_drbert  = (y_proba_drbert >= THRESHOLD).astype(int)

drbert_metrics = {
    "model":     "DrBERT (medecine FR)",
    "accuracy":  round(accuracy_score(y_test, y_pred_drbert), 4),
    "precision": round(precision_score(y_test, y_pred_drbert, zero_division=0), 4),
    "recall":    round(recall_score(y_test, y_pred_drbert, zero_division=0), 4),
    "f1":        round(f1_score(y_test, y_pred_drbert, zero_division=0), 4),
    "auc_roc":   round(roc_auc_score(y_test, y_proba_drbert), 4),
}
print(f"  Accuracy:{drbert_metrics['accuracy']}  F1:{drbert_metrics['f1']}  AUC:{drbert_metrics['auc_roc']}")

# ─────────────────────────────────────────────────────────────────
# Sauvegarde metriques
# ─────────────────────────────────────────────────────────────────
all_metrics = [lr_metrics, rf_metrics, xgb_metrics, drbert_metrics]
with open("results/metrics_results.json", "w", encoding="utf-8") as f:
    json.dump(all_metrics, f, indent=2, ensure_ascii=False)
print("\n  metrics_results.json OK")

# ─────────────────────────────────────────────────────────────────
# 8. Visualisations
# ─────────────────────────────────────────────────────────────────
print("\n[8/8] Generation des visualisations...")

MODELS_INFO = [
    ("Logistic Regression",  y_pred_lr,     y_proba_lr,     "#6366f1"),
    ("Random Forest",        y_pred_rf,     y_proba_rf,     "#0ea5e9"),
    ("XGBoost",              y_pred_xgb,    y_proba_xgb,    "#f59e0b"),
    ("DrBERT (med. FR)",     y_pred_drbert, y_proba_drbert, "#10b981"),
]

# ── Figure 1 : Matrices de confusion (2x2) ────────────────────────
fig, axes = plt.subplots(2, 2, figsize=(12, 10))
axes = axes.flatten()

for ax, (name, preds, _, _col) in zip(axes, MODELS_INFO):
    cm = confusion_matrix(y_test, preds)
    sns.heatmap(
        cm, annot=True, fmt="d", cmap="Blues", ax=ax,
        xticklabels=["Inadapte (0)", "Adapte (1)"],
        yticklabels=["Inadapte (0)", "Adapte (1)"],
        linewidths=0.5, annot_kws={"size": 14, "weight": "bold"},
        cbar=False,
    )
    acc = accuracy_score(y_test, preds)
    f1  = f1_score(y_test, preds, zero_division=0)
    ax.set_title(f"{name}\nAccuracy={acc:.3f}  F1={f1:.3f}",
                 fontsize=11, fontweight="bold", pad=8)
    ax.set_xlabel("Prediction", fontsize=10)
    ax.set_ylabel("Realite", fontsize=10)
    ax.tick_params(labelsize=9)

fig.suptitle("Matrices de Confusion — NavinMed CDSS\nEvaluation sur descriptions de symptomes non vues",
             fontsize=13, fontweight="bold", y=1.01)
plt.tight_layout()
plt.savefig("results/confusion_matrix.png", dpi=150, bbox_inches="tight")
plt.close()
print("  confusion_matrix.png OK")

# ── Figure 2 : Courbes ROC ────────────────────────────────────────
fig, ax = plt.subplots(figsize=(8, 7))
for name, _, probas, color in MODELS_INFO:
    fpr, tpr, _ = roc_curve(y_test, probas)
    auc = roc_auc_score(y_test, probas)
    ax.plot(fpr, tpr, label=f"{name} (AUC = {auc:.4f})", linewidth=2.5, color=color)

ax.plot([0, 1], [0, 1], "k--", linewidth=1.2, alpha=0.6, label="Aleatoire (AUC = 0.50)")
ax.fill_between([0, 1], [0, 1], alpha=0.04, color="gray")
ax.set_xlabel("Taux de Faux Positifs (FPR)", fontsize=12)
ax.set_ylabel("Taux de Vrais Positifs (TPR)", fontsize=12)
ax.set_title("Courbes ROC — NavinMed CDSS\nComparaison LR / RF / XGBoost / DrBERT",
             fontsize=12, fontweight="bold")
ax.legend(fontsize=10, loc="lower right")
ax.set_xlim([-0.01, 1.01])
ax.set_ylim([-0.01, 1.05])
ax.spines[["top", "right"]].set_visible(False)
ax.yaxis.grid(True, alpha=0.25, linestyle="--")
ax.xaxis.grid(True, alpha=0.25, linestyle="--")
plt.tight_layout()
plt.savefig("results/roc_curves.png", dpi=150, bbox_inches="tight")
plt.close()
print("  roc_curves.png OK")

# ── Figure 3 : Tableau metriques ─────────────────────────────────
metric_cols = ["Accuracy", "Precision", "Recall", "F1-Score", "AUC-ROC"]
metric_keys = ["accuracy", "precision", "recall", "f1", "auc_roc"]

fig, ax = plt.subplots(figsize=(12, 2.8))
ax.axis("off")

table_data = [[f"{m[k]:.4f}" for k in metric_keys] for m in all_metrics]
row_labels = [m["model"] for m in all_metrics]
best_idx   = max(range(len(all_metrics)), key=lambda i: all_metrics[i]["f1"])

tbl = ax.table(
    cellText=table_data, rowLabels=row_labels,
    colLabels=metric_cols, cellLoc="center", loc="center",
)
tbl.auto_set_font_size(False)
tbl.set_fontsize(11)
tbl.scale(1.4, 2.0)

HEADER_BG = "#1e3a5f"
ROW_BG    = ["#f0f4ff", "#e8f5e9", "#fff8e1", "#fce4ec"]
for j in range(len(metric_cols)):
    cell = tbl[0, j]
    cell.set_facecolor(HEADER_BG)
    cell.set_text_props(color="white", fontweight="bold")

for i in range(len(all_metrics)):
    for j in range(len(metric_cols)):
        cell = tbl[i + 1, j]
        cell.set_facecolor(ROW_BG[i])
        if metric_keys[j] == "f1" and i == best_idx:
            cell.set_facecolor("#c8e6c9")
            cell.set_text_props(fontweight="bold")

ax.set_title("Resultats — NavinMed CDSS (split sans contamination, n_test=240)",
             fontsize=12, fontweight="bold", pad=12, y=0.98)
plt.tight_layout()
plt.savefig("results/metrics_table.png", dpi=150, bbox_inches="tight")
plt.close()
print("  metrics_table.png OK")

# ── Figure 4 : Barres comparaison ────────────────────────────────
fig, ax = plt.subplots(figsize=(13, 6))
x      = np.arange(len(metric_keys))
width  = 0.19
colors_bar = ["#6366f1", "#0ea5e9", "#f59e0b", "#10b981"]

for i, (m, color) in enumerate(zip(all_metrics, colors_bar)):
    vals = [m[k] for k in metric_keys]
    bars = ax.bar(x + i * width, vals, width,
                  label=m["model"], color=color, alpha=0.88, edgecolor="white")
    for bar, val in zip(bars, vals):
        ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.006,
                f"{val:.3f}", ha="center", va="bottom", fontsize=7.5, fontweight="bold")

ax.set_ylabel("Score", fontsize=12)
ax.set_title("Comparaison Modeles — NavinMed CDSS\nLR / RF / XGBoost / DrBERT",
             fontsize=12, fontweight="bold")
ax.set_xticks(x + width * 1.5)
ax.set_xticklabels(metric_cols, fontsize=11)
ax.legend(fontsize=10, loc="lower right")
ax.set_ylim(0, 1.18)
ax.yaxis.grid(True, alpha=0.3, linestyle="--")
ax.set_axisbelow(True)
ax.spines[["top", "right"]].set_visible(False)
plt.tight_layout()
plt.savefig("results/final_comparison.png", dpi=150, bbox_inches="tight")
plt.close()
print("  final_comparison.png OK")

# ─────────────────────────────────────────────────────────────────
# Rapport final
# ─────────────────────────────────────────────────────────────────
best = max(all_metrics, key=lambda m: m["f1"])
print("\n" + "=" * 65)
print("RAPPORT FINAL — NavinMed CDSS")
print("=" * 65)
print(f"{'Modele':<25} {'Accuracy':>9} {'Precision':>10} {'Recall':>8} {'F1':>8} {'AUC-ROC':>9}")
print("-" * 65)
for m in all_metrics:
    marker = " <- meilleur" if m["model"] == best["model"] else ""
    print(f"{m['model']:<25} {m['accuracy']:>9} {m['precision']:>10} "
          f"{m['recall']:>8} {m['f1']:>8} {m['auc_roc']:>9}{marker}")
print("=" * 65)
print(f"\nSplit : par symptoms_text (test = {len(test_syms)} descriptions non vues)")
print(f"Train : {len(df_train)} ex.  Test : {len(df_test)} ex.")
print(f"\nFichiers generes dans results/ :")
print("  confusion_matrix.png  roc_curves.png")
print("  metrics_table.png     final_comparison.png  metrics_results.json")
print("\nPFE Final termine [OK]")
