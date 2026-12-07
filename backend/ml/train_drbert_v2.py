"""
Phase 5d — Fine-tuning DrBERT V3
Dataset : medical_dataset_fr_v3.csv (ratio 1.0 exact, sans fusion V1)
Améliorations v3 :
  - Base : camembert-base (fresh start, vrai train/test split)
  - Dataset V3 équilibré ratio 1.0 (4 négatifs par symptôme)
  - Seuil de décision 0.65 à l'inférence (conservateur)
  - LR 2e-5 (entraînement depuis zéro, pas fine-tuning)
"""
import torch
import pandas as pd
import numpy as np
import json
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score, f1_score, precision_score,
    recall_score, roc_auc_score
)
from sklearn.utils.class_weight import compute_class_weight
from torch import nn
from torch.utils.data import Dataset
from transformers import (
    PreTrainedTokenizerFast,
    AutoModelForSequenceClassification,
    TrainingArguments,
    Trainer,
    EarlyStoppingCallback,
)
import warnings
warnings.filterwarnings("ignore")

Path("models").mkdir(exist_ok=True)
Path("results").mkdir(exist_ok=True)

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print("="*65)
print("PHASE 5d — FINE-TUNING DrBERT V3 — CAMEMBERT BASE + DATASET V3")
print("="*65)
print(f"Device : {device}")
if torch.cuda.is_available():
    print(f"GPU    : {torch.cuda.get_device_name(0)}")


# ── 1. Dataset ──────────────────────────────────────────────────
print("\n[1/6] Chargement dataset V3 (ratio 1.0)...")
df = pd.read_csv("data/medical_dataset_fr_v3.csv")
df["input_text"] = df["symptoms_text"] + " [MED] " + df["medicament"]
X = df["input_text"].tolist()
y = df["label_pertinence"].tolist()

print(f"  Total          : {len(df)} exemples")
print(f"  Pathologies    : {df['pathologie'].nunique()}")
print(f"  Médicaments    : {df['medicament'].nunique()}")
print(f"  Label 1        : {sum(y)}")
print(f"  Label 0        : {len(y) - sum(y)}")
print(f"  Ratio          : {sum(y)/(len(y)-sum(y)):.2f}")

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)
X_train, X_val, y_train, y_val = train_test_split(
    X_train, y_train, test_size=0.1, random_state=42, stratify=y_train
)
print(f"  Train : {len(X_train)} | Val : {len(X_val)} | Test : {len(X_test)}")


# ── 2. Tokenizer ────────────────────────────────────────────────
print("\n[2/6] Chargement tokenizer CamemBERT base...")
MODEL_NAME = "Dr-BERT/DrBERT-7GB"
THRESHOLD  = 0.65   # seuil conservateur pour label=1 à l'inférence

tokenizer = PreTrainedTokenizerFast.from_pretrained(MODEL_NAME)
print("  Tokenizer chargé")

MAX_LEN = 128

class MedicalDataset(Dataset):
    def __init__(self, texts, labels):
        self.encodings = tokenizer(
            texts, truncation=True, padding=True,
            max_length=MAX_LEN, return_tensors="pt"
        )
        self.labels = torch.tensor(labels, dtype=torch.long)

    def __len__(self):
        return len(self.labels)

    def __getitem__(self, idx):
        return {
            "input_ids":      self.encodings["input_ids"][idx],
            "attention_mask": self.encodings["attention_mask"][idx],
            "labels":         self.labels[idx],
        }


# ── 3. Datasets + Class weights ─────────────────────────────────
print("\n[3/6] Tokenisation + Class weights...")
train_dataset = MedicalDataset(X_train, y_train)
val_dataset   = MedicalDataset(X_val,   y_val)
test_dataset  = MedicalDataset(X_test,  y_test)

weights = compute_class_weight(
    class_weight="balanced",
    classes=np.array([0, 1]),
    y=y_train
)
class_weights = torch.tensor(weights, dtype=torch.float32).to(device)
print(f"  Class weights — 0: {weights[0]:.4f} | 1: {weights[1]:.4f}")


# ── 4. Modèle CamemBERT base ────────────────────────────────────
print("\n[4/6] Chargement CamemBERT base (fresh start)...")
model = AutoModelForSequenceClassification.from_pretrained(
    MODEL_NAME,
    num_labels=2,
)
model = model.to(device)
print(f"  Modele charge — {sum(p.numel() for p in model.parameters())/1e6:.1f}M parametres")
print(f"  Base : camembert-base (vrai train/test split, pas de fuite)")


# ── 5. WeightedTrainer ──────────────────────────────────────────
class WeightedTrainer(Trainer):
    def compute_loss(self, model, inputs, return_outputs=False, **kwargs):
        labels  = inputs.pop("labels")
        outputs = model(**inputs)
        logits  = outputs.logits
        loss_fn = nn.CrossEntropyLoss(weight=class_weights)
        loss    = loss_fn(logits, labels)
        return (loss, outputs) if return_outputs else loss

def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds  = np.argmax(logits, axis=1)
    probas = torch.softmax(
        torch.tensor(logits, dtype=torch.float32), dim=1
    )[:, 1].numpy()
    return {
        "accuracy":  round(accuracy_score(labels, preds), 4),
        "f1":        round(f1_score(labels, preds, zero_division=0), 4),
        "precision": round(precision_score(labels, preds, zero_division=0), 4),
        "recall":    round(recall_score(labels, preds, zero_division=0), 4),
        "auc_roc":   round(roc_auc_score(labels, probas), 4),
    }

training_args = TrainingArguments(
    output_dir                  = "models/drbert_v3_checkpoints",
    num_train_epochs            = 5,
    per_device_train_batch_size = 16,
    per_device_eval_batch_size  = 32,
    warmup_steps                = 50,
    weight_decay                = 0.01,
    learning_rate               = 2e-5,   # LR standard pour fine-tuning depuis base
    eval_strategy               = "epoch",
    save_strategy               = "epoch",
    load_best_model_at_end      = True,
    metric_for_best_model       = "f1",
    logging_dir                 = "results/drbert_v3_logs",
    logging_steps               = 20,
    fp16                        = torch.cuda.is_available(),
    dataloader_num_workers      = 0,
    report_to                   = "none",
    save_total_limit            = 2,
)

trainer = WeightedTrainer(
    model           = model,
    args            = training_args,
    train_dataset   = train_dataset,
    eval_dataset    = val_dataset,
    compute_metrics = compute_metrics,
    callbacks       = [EarlyStoppingCallback(early_stopping_patience=2)],
)

print("\n[5/6] Fine-tuning DrBERT V3 (camembert-base)...")
print(f"  Epochs  : {training_args.num_train_epochs}")
print(f"  Batch   : {training_args.per_device_train_batch_size}")
print(f"  LR      : {training_args.learning_rate} (réduit pour fine-tuning)")
print(f"  FP16    : {training_args.fp16}")
print()

train_result = trainer.train()
t = train_result.metrics["train_runtime"]
print(f"\n  Training terminé ✓ — {t:.0f}s ({t/60:.1f} min)")


# ── 6. Évaluation ───────────────────────────────────────────────
print("\n[6/6] Evaluation sur jeu de test...")
predictions = trainer.predict(test_dataset)
logits      = predictions.predictions
probas      = torch.softmax(
    torch.tensor(logits, dtype=torch.float32), dim=1
)[:, 1].numpy()
labels      = predictions.label_ids

# seuil 0.65 — conservateur pour éviter faux positifs médicaments
preds_thresh = (probas >= THRESHOLD).astype(int)
preds_argmax = np.argmax(logits, axis=1)

print(f"\n  Seuil argmax (0.5)  vs  seuil conservateur ({THRESHOLD})")
for name, p in [("argmax 0.5", preds_argmax), (f"seuil {THRESHOLD}", preds_thresh)]:
    print(f"  [{name}]  acc={accuracy_score(labels,p):.4f}  "
          f"prec={precision_score(labels,p,zero_division=0):.4f}  "
          f"rec={recall_score(labels,p,zero_division=0):.4f}  "
          f"f1={f1_score(labels,p,zero_division=0):.4f}")

preds = preds_thresh   # utiliser seuil conservateur comme résultat final

drbert_v2_metrics = {
    "model":     "DrBERT V3 (camembert-base, dataset V3, seuil 0.65)",
    "accuracy":  round(accuracy_score(labels, preds), 4),
    "precision": round(precision_score(labels, preds, zero_division=0), 4),
    "recall":    round(recall_score(labels, preds, zero_division=0), 4),
    "f1":        round(f1_score(labels, preds, zero_division=0), 4),
    "auc_roc":   round(roc_auc_score(labels, probas), 4),
    "threshold": THRESHOLD,
}

print("\n" + "="*65)
print("RESULTATS DrBERT V3")
print("="*65)
for k, v in drbert_v2_metrics.items():
    if k != "model":
        print(f"  {k:12} : {v}")

# Comparaison V1 vs V2
try:
    with open("results/metrics_final.json", "r", encoding="utf-8") as f:
        previous = json.load(f)
except:
    previous = []

all_metrics = previous + [drbert_v2_metrics]

print("\n" + "="*65)
print("COMPARAISON COMPLÈTE")
print("="*65)
print(f"{'Modèle':<35} {'F1':>8} {'AUC-ROC':>9}")
print("-"*55)
best = max(all_metrics, key=lambda x: x["f1"])
for m in all_metrics:
    marker = " ← meilleur" if m["model"] == best["model"] else ""
    print(f"{m['model']:<35} {m['f1']:>8} {m['auc_roc']:>9}{marker}")
print("="*65)

with open("results/metrics_final_v3.json", "w", encoding="utf-8") as f:
    json.dump(all_metrics, f, indent=2, ensure_ascii=False)

# Graphe comparaison
fig, ax = plt.subplots(figsize=(14, 6))
cols      = ["accuracy", "precision", "recall", "f1", "auc_roc"]
labels_fr = ["Accuracy", "Precision", "Recall", "F1-Score", "AUC-ROC"]
x         = np.arange(len(cols))
colors    = ["#4f46e5", "#06b6d4", "#f59e0b", "#10b981", "#e11d48", "#8b5cf6"]
width     = 0.13

for i, (m, color) in enumerate(zip(all_metrics, colors)):
    vals = [m.get(c, 0) for c in cols]
    bars = ax.bar(x + i * width, vals, width,
                  label=m["model"][:25], color=color,
                  alpha=0.88, edgecolor="white")
    for bar, val in zip(bars, vals):
        ax.text(bar.get_x() + bar.get_width()/2,
                bar.get_height() + 0.004,
                f"{val:.3f}", ha="center", va="bottom",
                fontsize=6.5, fontweight="bold")

ax.set_ylabel("Score", fontsize=12)
ax.set_title("Comparaison finale — Tous modèles\nNavinMed CDSS — Médecine Générale FR",
             fontsize=12, fontweight="bold")
ax.set_xticks(x + width * 2.5)
ax.set_xticklabels(labels_fr, fontsize=10)
ax.legend(fontsize=7, loc="lower right")
ax.set_ylim(0, 1.18)
ax.yaxis.grid(True, alpha=0.3, linestyle="--")
ax.set_axisbelow(True)
ax.spines[["top","right"]].set_visible(False)
plt.tight_layout()
plt.savefig("results/final_comparison_v3.png", dpi=150, bbox_inches="tight")
plt.close()
print("\n  final_comparison_v2.png ✓")

model.save_pretrained("models/drbert_finetuned_v3")
tokenizer.save_pretrained("models/drbert_finetuned_v3")
import json as _json
with open("models/drbert_finetuned_v3/threshold.json", "w") as _f:
    _json.dump({"threshold": THRESHOLD}, _f)
print("  DrBERT V3 sauvegarde dans models/drbert_finetuned_v3/")
print("  Seuil conservateur sauvegarde dans threshold.json")
print("\nPhase 5d terminee")