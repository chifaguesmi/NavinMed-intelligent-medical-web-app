"""
Script d'entraînement du modèle XGBoost pour NavinMed.
Entraîne un classifieur symptômes → médicament approprié.
Usage : python ml/train_model.py
"""

import joblib
import unicodedata
import numpy as np
from pathlib import Path
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score
import xgboost as xgb

# ── Données d'entraînement ─────────────────────────────────────────────────
# Format : (symptômes/contexte, médicament, approprié 1 ou 0)

TRAINING_DATA = [
    # ── Analgésiques / Antipyrétiques ──────────────────────────────────────
    ("fièvre température élevée hyperthermie douleur corps", "Paracétamol", 1),
    ("douleur céphalée maux de tête migraine légère", "Paracétamol", 1),
    ("fièvre enfant température 38 39 degrés", "Paracétamol", 1),
    ("douleur dentaire odontologie légère modérée", "Paracétamol", 1),
    ("douleur post-opératoire légère intervention chirurgicale", "Paracétamol", 1),
    ("douleur musculaire courbature myalgie", "Paracétamol", 1),
    ("grippe syndrome grippal courbatures fièvre", "Paracétamol", 1),
    ("douleur lombaire lombalgie légère", "Paracétamol", 1),
    ("hypertension artérielle tension élevée", "Paracétamol", 0),
    ("diabète glycémie élevée insulinorésistance", "Paracétamol", 0),
    ("infection bactérienne angine streptocoque", "Paracétamol", 0),
    ("asthme bronchospasme dyspnée sifflement", "Paracétamol", 0),

    # ── AINS ──────────────────────────────────────────────────────────────
    ("douleur arthrose arthrite inflammation articulaire", "Ibuprofène", 1),
    ("douleur règles dysménorrhée crampes menstruelles", "Ibuprofène", 1),
    ("inflammation tendinite entorse douleur musculaire", "Ibuprofène", 1),
    ("céphalée migraine douleur intense", "Ibuprofène", 1),
    ("douleur dentaire inflammation gingivale", "Ibuprofène", 1),
    ("fièvre douleur modérée anti-inflammatoire nécessaire", "Ibuprofène", 1),
    ("douleur post-traumatique contusion hématome", "Ibuprofène", 1),
    ("infection urinaire cystite brûlure miction", "Ibuprofène", 0),
    ("ulcère gastrique gastrite hémorragie digestive", "Ibuprofène", 0),
    ("insuffisance rénale problème rénal créatinine élevée", "Ibuprofène", 0),
    ("asthme bronchospasme hypersensibilité AINS", "Ibuprofène", 0),
    ("grossesse troisième trimestre femme enceinte", "Ibuprofène", 0),

    # ── Antibiotiques ──────────────────────────────────────────────────────
    ("angine bactérienne streptocoque infection gorge", "Amoxicilline", 1),
    ("otite moyenne aiguë infection oreille enfant", "Amoxicilline", 1),
    ("sinusite bactérienne surinfection sinusienne", "Amoxicilline", 1),
    ("pneumonie communautaire infection pulmonaire", "Amoxicilline", 1),
    ("infection cutanée cellulite impétigo bactérien", "Amoxicilline", 1),
    ("infection dentaire abcès dentaire bactérien", "Amoxicilline", 1),
    ("infection urinaire cystite bactérienne femme", "Amoxicilline", 1),
    ("infection respiratoire haute bactérienne", "Amoxicilline", 1),
    ("grippe virale rhinite virale virus", "Amoxicilline", 0),
    ("allergie rhinite allergique pollen acariens", "Amoxicilline", 0),
    ("hypertension artérielle tension élevée", "Amoxicilline", 0),
    ("dépression anxiété trouble humeur", "Amoxicilline", 0),
    ("diabète type 2 glycémie hyperglycémie", "Amoxicilline", 0),

    # ── Azithromycine ──────────────────────────────────────────────────────
    ("pneumonie atypique Mycoplasma légionellose", "Azithromycine", 1),
    ("infection respiratoire allergie pénicilline", "Azithromycine", 1),
    ("sinusite allergie amoxicilline alternative", "Azithromycine", 1),
    ("infection sexuellement transmissible chlamydia", "Azithromycine", 1),
    ("angine bactérienne allergie bêta-lactamine", "Azithromycine", 1),
    ("tuberculose pneumocoque résistant", "Azithromycine", 0),
    ("hypertension artérielle cardiovasculaire", "Azithromycine", 0),

    # ── Antihypertenseurs ─────────────────────────────────────────────────
    ("hypertension artérielle tension 14/9 15/9 16/10", "Amlodipine", 1),
    ("hypertension essentielle tension élevée angine poitrine", "Amlodipine", 1),
    ("hypertension cardiopathie ischémique prévention", "Amlodipine", 1),
    ("insuffisance coronarienne angor tension élevée", "Amlodipine", 1),
    ("hypertension patient âgé tension systolique isolée", "Amlodipine", 1),
    ("infection bactérienne fièvre angine", "Amlodipine", 0),
    ("diabète type 1 insulinodépendant glycémie", "Amlodipine", 0),
    ("grippe rhinite virale toux sèche", "Amlodipine", 0),
    ("migraine céphalée douleur tête", "Amlodipine", 0),

    ("hypertension artérielle insuffisance cardiaque oedème", "Ramipril", 1),
    ("hypertension diabétique néphropathie diabétique protection rénale", "Ramipril", 1),
    ("insuffisance cardiaque fraction éjection réduite", "Ramipril", 1),
    ("post-infarctus prévention secondaire cardioprotection", "Ramipril", 1),
    ("grossesse premier trimestre femme enceinte hypertension", "Ramipril", 0),
    ("hyperkaliémie potassium élevé insuffisance rénale sévère", "Ramipril", 0),
    ("infection virale grippe rhinite", "Ramipril", 0),

    # ── Antidiabétiques ───────────────────────────────────────────────────
    ("diabète type 2 glycémie élevée hyperglycémie insulinorésistance", "Metformine", 1),
    ("diabète obésité surpoids IMC élevé glycémie", "Metformine", 1),
    ("prédiabète prévention diabète glycémie limite", "Metformine", 1),
    ("diabète type 2 hémoglobine glyquée HbA1c élevée", "Metformine", 1),
    ("insuffisance rénale sévère DFG réduit créatinine élevée", "Metformine", 0),
    ("insuffisance hépatique cirrhose alcoolisme", "Metformine", 0),
    ("infection urinaire cystite douleur miction", "Metformine", 0),
    ("angine streptocoque bactérienne gorge", "Metformine", 0),
    ("hypertension artérielle tension élevée", "Metformine", 0),

    # ── Antihistaminiques ─────────────────────────────────────────────────
    ("rhinite allergique pollen acariens allergie saisonnière", "Cétirizine", 1),
    ("urticaire prurit allergie cutanée", "Cétirizine", 1),
    ("conjonctivite allergique yeux rouges prurit oculaire", "Cétirizine", 1),
    ("allergie alimentaire réaction allergique légère", "Cétirizine", 1),
    ("eczéma allergique dermatite prurit cutané", "Cétirizine", 1),
    ("rhinite allergique saisonnière printemps été", "Cétirizine", 1),
    ("infection bactérienne angine fièvre", "Cétirizine", 0),
    ("hypertension artérielle tension élevée", "Cétirizine", 0),
    ("diabète glycémie élevée", "Cétirizine", 0),
    ("asthme bronchospasme dyspnée", "Cétirizine", 0),

    # ── Bronchodilatateurs ────────────────────────────────────────────────
    ("asthme bronchospasme dyspnée sifflement sibilants", "Salbutamol", 1),
    ("BPCO exacerbation bronchite chronique obstruction", "Salbutamol", 1),
    ("crise asthme dyspnée aiguë bronchospasme urgent", "Salbutamol", 1),
    ("asthme effort sport bronchospasme exercice", "Salbutamol", 1),
    ("hypertension artérielle tension élevée", "Salbutamol", 0),
    ("infection bactérienne angine fièvre", "Salbutamol", 0),
    ("rhinite allergique éternuements", "Salbutamol", 0),

    # ── Statines ──────────────────────────────────────────────────────────
    ("hypercholestérolémie LDL élevé dyslipidémie risque cardiovasculaire", "Atorvastatine", 1),
    ("prévention cardiovasculaire infarctus AVC dyslipidémie", "Atorvastatine", 1),
    ("cholestérol élevé LDL triglycerides risque coronarien", "Atorvastatine", 1),
    ("post-infarctus prévention secondaire dyslipidémie", "Atorvastatine", 1),
    ("infection bactérienne fièvre angine", "Atorvastatine", 0),
    ("allergie rhinite allergique saisonnière", "Atorvastatine", 0),
    ("asthme bronchospasme dyspnée", "Atorvastatine", 0),
    ("grossesse allaitement femme enceinte", "Atorvastatine", 0),

    # ── Antiulcéreux ──────────────────────────────────────────────────────
    ("ulcère gastrique gastrite reflux gastro-oesophagien pyrosis", "Oméprazole", 1),
    ("reflux acide brûlures estomac oesophagite RGO", "Oméprazole", 1),
    ("gastrite Helicobacter pylori traitement éradication", "Oméprazole", 1),
    ("protection gastrique AINS anti-inflammatoire", "Oméprazole", 1),
    ("dyspepsie douleur épigastrique acidité", "Oméprazole", 1),
    ("infection bactérienne angine streptocoque", "Oméprazole", 0),
    ("hypertension artérielle tension élevée", "Oméprazole", 0),
    ("rhinite allergique pollen éternuements", "Oméprazole", 0),

    # ── Antidépresseurs ───────────────────────────────────────────────────
    ("dépression épisode dépressif majeur tristesse anhédonie", "Sertraline", 1),
    ("trouble anxieux généralisé anxiété chronique", "Sertraline", 1),
    ("trouble panique attaques panique anxiété", "Sertraline", 1),
    ("TOC trouble obsessionnel compulsif", "Sertraline", 1),
    ("dépression post-partum dépression maternelle", "Sertraline", 1),
    ("infection bactérienne angine fièvre", "Sertraline", 0),
    ("hypertension artérielle tension élevée", "Sertraline", 0),
    ("diabète glycémie élevée", "Sertraline", 0),
    ("asthme bronchospasme dyspnée", "Sertraline", 0),

    # ── Anticoagulants ────────────────────────────────────────────────────
    ("fibrillation auriculaire prévention AVC thromboembolie", "Rivaroxaban", 1),
    ("thrombose veineuse profonde embolie pulmonaire traitement", "Rivaroxaban", 1),
    ("prévention TVP chirurgie orthopédique thromboprophylaxie", "Rivaroxaban", 1),
    ("embolie pulmonaire traitement anticoagulation", "Rivaroxaban", 1),
    ("saignement actif hémorragie risque hémorragique élevé", "Rivaroxaban", 0),
    ("infection bactérienne angine fièvre", "Rivaroxaban", 0),
    ("diabète glycémie élevée hyperglycémie", "Rivaroxaban", 0),
    ("allergie rhinite allergique pollen", "Rivaroxaban", 0),

    # ── Antitussifs / Mucolytiques ────────────────────────────────────────
    ("toux sèche irritative bronchite virale non productive", "Dextromethorphane", 1),
    ("toux persistante sèche après infection virale", "Dextromethorphane", 1),
    ("toux nocturne perturbant sommeil non productive", "Dextromethorphane", 1),
    ("toux grasse productive expectorations sécrétions", "Dextromethorphane", 0),
    ("hypertension artérielle tension élevée", "Dextromethorphane", 0),
    ("infection bactérienne surinfection pulmonaire", "Dextromethorphane", 0),

    ("toux grasse productive mucus expectorations sécrétions", "Ambroxol", 1),
    ("bronchite aiguë sécrétions épaisses fluidification", "Ambroxol", 1),
    ("BPCO mucus hypersécrétion bronchique", "Ambroxol", 1),
    ("toux sèche non productive irritative", "Ambroxol", 0),
    ("hypertension artérielle tension élevée", "Ambroxol", 0),

    # ── Corticoïdes ───────────────────────────────────────────────────────
    ("inflammation sévère réaction allergique grave urticaire angioedème", "Prednisolone", 1),
    ("asthme exacerbation sévère corticothérapie courte durée", "Prednisolone", 1),
    ("poussée inflammatoire maladie auto-immune rhumatoïde", "Prednisolone", 1),
    ("eczéma sévère dermatite atopique inflammation cutanée", "Prednisolone", 1),
    ("infection bactérienne sans inflammation immunodépression", "Prednisolone", 0),
    ("hypertension artérielle déséquilibrée", "Prednisolone", 0),
    ("diabète déséquilibré hyperglycémie corticoïdes contre-indiqués", "Prednisolone", 0),

    # ── Médicaments contextes particuliers ───────────────────────────────
    ("épilepsie crise comitiale traitement de fond", "Valproate", 1),
    ("trouble bipolaire prévention rechute stabilisateur humeur", "Valproate", 1),
    ("migraine prophylaxie prévention crises récurrentes", "Valproate", 1),
    ("grossesse femme enceinte tératogène contre-indication absolue", "Valproate", 0),
    ("infection urinaire cystite brûlure", "Valproate", 0),

    ("goutte hyperuricémie crise douloureuse acide urique", "Allopurinol", 1),
    ("prévention lithiase urique calcul rénal acide urique", "Allopurinol", 1),
    ("crise aiguë goutte articulation rouge gonflée", "Allopurinol", 0),
    ("infection bactérienne angine fièvre", "Allopurinol", 0),
    ("hypertension artérielle tension élevée", "Allopurinol", 0),

    # ── Exemples supplémentaires pour balance ─────────────────────────────
    ("douleur neuropathique névralgie postzostérienne diabétique", "Gabapentine", 1),
    ("épilepsie traitement adjuvant crises partielles", "Gabapentine", 1),
    ("infection bactérienne angine", "Gabapentine", 0),
    ("hypertension artérielle tension élevée", "Gabapentine", 0),
    ("allergie rhinite allergique pollen", "Gabapentine", 0),

    ("hypothyroïdie TSH élevée thyroïde insuffisante", "Lévothyroxine", 1),
    ("goitre hypothyroïdie subclinique TSH", "Lévothyroxine", 1),
    ("hyperthyroïdie TSH basse thyroïde hyperactive", "Lévothyroxine", 0),
    ("infection bactérienne angine fièvre", "Lévothyroxine", 0),
    ("hypertension artérielle tension élevée", "Lévothyroxine", 0),

    ("insuffisance cardiaque oedème rétention hydrosodée", "Furosémide", 1),
    ("hypertension résistante diurétique de l'anse", "Furosémide", 1),
    ("oedème pulmonaire aigu surcharge hydrique", "Furosémide", 1),
    ("déshydratation hypovolémie hypotension", "Furosémide", 0),
    ("infection bactérienne angine fièvre", "Furosémide", 0),
    ("allergie rhinite pollen éternuements", "Furosémide", 0),

    ("infection urinaire haute pyélonéphrite bactérienne", "Ciprofloxacine", 1),
    ("infection cutanée profonde fasciite nécrosante Gram-négatif", "Ciprofloxacine", 1),
    ("diarrhée voyageur infection digestive bactérienne", "Ciprofloxacine", 1),
    ("grippe virale rhinite virus", "Ciprofloxacine", 0),
    ("allergie rhinite pollen", "Ciprofloxacine", 0),
    ("hypertension artérielle", "Ciprofloxacine", 0),

    ("vomissements nausées antiémétique post-opératoire chimiothérapie", "Ondansétron", 1),
    ("nausées vomissements grossesse hyperemesis gravidarum", "Ondansétron", 1),
    ("nausées chimiothérapie cytotoxique prévention", "Ondansétron", 1),
    ("infection bactérienne angine fièvre", "Ondansétron", 0),
    ("hypertension artérielle tension élevée", "Ondansétron", 0),
    ("allergie rhinite pollen éternuements", "Ondansétron", 0),
]


def main():
    print("=" * 60)
    print("NavinMed — Entraînement modèle XGBoost médical")
    print("=" * 60)

    def normalize(text: str) -> str:
        return unicodedata.normalize("NFD", text.lower()).encode("ascii", "ignore").decode()

    # Préparer les données (normalisées sans accents pour robustesse TF-IDF)
    texts = [normalize(f"{symptoms} [MED] {medication}") for symptoms, medication, _ in TRAINING_DATA]
    labels = [label for _, _, label in TRAINING_DATA]

    print(f"Données : {len(texts)} exemples ({sum(labels)} positifs, {len(labels)-sum(labels)} négatifs)")

    # TF-IDF vectorizer
    print("\n[1/3] Entraînement TF-IDF...")
    tfidf = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=5000,
        sublinear_tf=True,
        min_df=1,
    )
    X = tfidf.fit_transform(texts)
    y = np.array(labels)

    # Split train/test
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # XGBoost
    print("[2/3] Entraînement XGBoost...")
    model = xgb.XGBClassifier(
        n_estimators=200,
        max_depth=5,
        learning_rate=0.1,
        subsample=0.8,
        colsample_bytree=0.8,
        use_label_encoder=False,
        eval_metric="logloss",
        random_state=42,
        verbosity=0,
    )
    model.fit(X_train, y_train)

    # Évaluation
    y_pred = model.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    print(f"\nAccuracy sur test : {acc:.1%}")
    print("\nRapport de classification :")
    print(classification_report(y_test, y_pred, target_names=["Non adapté", "Adapté"]))

    # Sauvegarde
    print("[3/3] Sauvegarde des modèles...")
    out_dir = Path(__file__).parent / "models"
    out_dir.mkdir(parents=True, exist_ok=True)

    joblib.dump(model, out_dir / "xgboost_model.pkl")
    joblib.dump(tfidf,  out_dir / "tfidf_vectorizer.pkl")

    print(f"\n[OK] Modeles sauvegardes dans : {out_dir.resolve()}")
    print("   - xgboost_model.pkl")
    print("   - tfidf_vectorizer.pkl")

    # Test rapide
    print("\n── Test rapide ──────────────────────────────────────────")
    test_cases = [
        ("fièvre élevée température douleur corps grippe", "Paracétamol"),
        ("fièvre élevée température douleur corps grippe", "Metformine"),
        ("infection bactérienne angine streptocoque gorge rouge", "Amoxicilline"),
        ("infection bactérienne angine streptocoque gorge rouge", "Salbutamol"),
        ("hypertension artérielle tension 16/10", "Amlodipine"),
        ("rhinite allergique pollen printemps éternuements", "Cétirizine"),
    ]
    for symptoms, med in test_cases:
        text = f"{symptoms} [MED] {med}"
        vec = tfidf.transform([text])
        score = model.predict_proba(vec)[0][1]
        label = "✅ Adapté" if score >= 0.5 else "❌ Non adapté"
        print(f"  {label} ({score:.2f}) — '{med}' pour '{symptoms[:40]}...'")


if __name__ == "__main__":
    main()
