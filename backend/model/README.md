## Setup ML Model

### 1. Télécharger le dataset
Télécharger depuis Kaggle :
https://www.kaggle.com/datasets/itachi9604/disease-symptom-description-dataset

Mettre les 4 fichiers dans ce dossier `model/` :
- dataset.csv
- symptom_Description.csv
- symptom_precaution.csv
- Symptom-severity.csv

### 2. Générer les modèles
```bash
cd backend
python model/model.py
```
Résultat attendu : Accuracy 100% + 3 fichiers .pkl générés

### 3. Lancer le serveur
```bash
uvicorn main:app --reload
```

### 4. Tester
GET  http://localhost:8000/api/v1/predict/health
POST http://localhost:8000/api/v1/predict