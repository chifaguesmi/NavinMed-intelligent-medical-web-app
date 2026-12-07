# NavinMed - Module ML (aide à la décision clinique)

Pipeline d'entraînement et d'évaluation du modèle de classification utilisé par le
système de recommandation (CDSS) de NavinMed. Il s'agit d'un **outil d'aide à la décision**,
pas d'un outil de diagnostic : la décision finale reste celle du médecin.

## Modèles comparés

Logistic Regression, Random Forest, XGBoost (TF-IDF sur le texte des symptômes) et
**DrBERT** (modèle de langage biomédical français, fine-tuné).
Tous les modèles sont entraînés et évalués sur le **même split** (960 train / 240 test),
découpé par description de symptômes pour éviter toute fuite de données
(`train_pfe_final.py`).

## Résultats (jeu de test)

| Modèle | Accuracy | Precision | Recall | F1 | AUC-ROC |
|---|---|---|---|---|---|
| Logistic Regression | 0.8875 | 1.0000 | 0.7750 | 0.8732 | 0.9056 |
| Random Forest | 0.9250 | 1.0000 | 0.8500 | 0.9189 | 0.9906 |
| XGBoost | 0.8500 | 0.8621 | 0.8333 | 0.8475 | 0.8765 |
| **DrBERT (médecine FR)** | **0.9542** | 1.0000 | 0.9083 | **0.9520** | **0.9913** |

Graphiques (matrice de confusion, ROC, SHAP, comparaison) : dossier `results/`.

## Contenu

| Fichier | Rôle |
|---|---|
| `build_french_dataset.py`, `improve_dataset.py`, `prepare_dataset.py` | Construction et nettoyage du jeu de données (`data/`) |
| `train_models.py` | Baselines scikit-learn / XGBoost |
| `train_drbert_v2.py`, `train_pfe_final.py` | Fine-tuning DrBERT et comparaison finale |
| `evaluate_drbert_noise.py` | Robustesse au bruit (fautes de frappe, formulations) |
| `integrate_drbert.py`, `integrate_fastapi.py` | Intégration au backend FastAPI |
| `models/*.pkl` | Modèles classiques légers (versionnés) |

## Poids DrBERT

Les poids DrBERT (`model.safetensors`, ~440 Mo) et les checkpoints d'entraînement ne sont
pas versionnés (limite GitHub de 100 Mo par fichier). Pour les régénérer :

```bash
cd backend/ml
pip install -r requirements_ml.txt
pip install torch transformers   # requis pour DrBERT (non listés dans requirements_ml.txt)
python train_pfe_final.py
```
