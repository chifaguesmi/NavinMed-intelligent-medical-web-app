"""
Construction du dataset français spécialisé médecine générale.
Combine :
  1. Dataset Kaggle traduit en français (filtré sur 10 pathologies MG)
  2. Dataset from scratch avec variantes cliniques françaises
Output : data/medical_dataset_fr.csv
"""
import pandas as pd
import numpy as np
from pathlib import Path
import time

DATA_DIR = Path("data")
Path("models").mkdir(exist_ok=True)
Path("results").mkdir(exist_ok=True)

print("="*65)
print("CONSTRUCTION DU DATASET FRANÇAIS — MÉDECINE GÉNÉRALE")
print("="*65)


# ── PARTIE 1 — Traduction du dataset Kaggle ────────────────────

# Dictionnaire de traduction des symptômes anglais → français médical
SYMPTOM_TRANSLATION = {
    # Symptômes généraux
    "fever": "fièvre",
    "high_fever": "fièvre élevée",
    "mild_fever": "fébricule",
    "chills": "frissons",
    "fatigue": "fatigue",
    "weakness": "faiblesse générale",
    "malaise": "malaise général",
    "sweating": "transpiration excessive",
    "shivering": "tremblements",
    "weight_loss": "perte de poids",

    # Respiratoire
    "cough": "toux",
    "continuous_sneezing": "éternuements continus",
    "runny_nose": "écoulement nasal",
    "congestion": "congestion nasale",
    "breathlessness": "dyspnée",
    "chest_pain": "douleur thoracique",
    "phlegm": "expectorations",
    "throat_irritation": "irritation pharyngée",
    "sinus_pressure": "pression sinusale",
    "mucoid_sputum": "expectorations mucoïdes",
    "rusty_sputum": "crachats rouillés",
    "blood_in_sputum": "hémoptysie",

    # ORL / Allergie
    "watering_from_eyes": "larmoiements",
    "redness_of_eyes": "rougeur oculaire",
    "itching": "prurit",
    "skin_rash": "éruption cutanée",
    "nodal_skin_eruptions": "éruptions nodulaires",
    "dischromic_patches": "plaques dyschromiques",
    "patches_in_throat": "plaques pharyngées",

    # Digestif
    "vomiting": "vomissements",
    "nausea": "nausées",
    "diarrhoea": "diarrhée",
    "constipation": "constipation",
    "abdominal_pain": "douleur abdominale",
    "stomach_pain": "douleur gastrique",
    "acidity": "acidité gastrique",
    "loss_of_appetite": "anorexie",
    "stomach_bleeding": "hémorragie digestive",
    "distention_of_abdomen": "distension abdominale",
    "passage_of_gases": "flatulences",
    "indigestion": "dyspepsie",

    # Neurologique / Douleur
    "headache": "céphalées",
    "dizziness": "vertiges",
    "back_pain": "douleur lombaire",
    "neck_pain": "cervicalgie",
    "joint_pain": "arthralgie",
    "muscle_pain": "myalgie",
    "knee_pain": "gonalgie",
    "hip_joint_pain": "coxalgie",
    "stiff_neck": "raideur nucale",
    "movement_stiffness": "raideur articulaire",

    # Urinaire
    "burning_micturition": "brûlures mictionnelles",
    "spotting_urination": "dysurie",
    "dark_urine": "urines foncées",
    "yellow_urine": "urines jaunes",
    "bladder_discomfort": "inconfort vésical",
    "foul_smell_of_urine": "urines malodorantes",
    "continuous_feel_of_urine": "pollakiurie",

    # Cardiovasculaire
    "high_blood_pressure": "hypertension artérielle",
    "fast_heart_rate": "tachycardie",
    "palpitations": "palpitations",
    "chest_tightness": "oppression thoracique",

    # Métabolique / Diabète
    "increased_appetite": "polyphagie",
    "polyuria": "polyurie",
    "polydipsia": "polydipsie",
    "excessive_hunger": "faim excessive",
    "blurred_vision": "vision floue",
    "obesity": "obésité",
    "irregular_sugar_level": "glycémie irrégulière",

    # Autres
    "sweats": "sueurs",
    "cold_hands_and_feets": "extrémités froides",
    "puffy_face_and_eyes": "œdème facial",
    "enlarged_thyroid": "goitre",
    "brittle_nails": "ongles cassants",
    "swollen_legs": "œdème des membres inférieurs",
    "swollen_blood_vessels": "varicosités",
    "prominent_veins_on_calf": "veines saillantes",
    "irritability": "irritabilité",
    "altered_sensorium": "confusion mentale",
    "depression": "dépression",
    "anxiety": "anxiété",
    "mood_swings": "labilité émotionnelle",
    "lack_of_concentration": "troubles de la concentration",
}

# Pathologies médecine générale à garder (Kaggle names)
MG_PATHOLOGIES_KAGGLE = {
    "Common Cold":              "Rhinopharyngite",
    "Pneumonia":                "Pneumonie",
    "Bronchial Asthma":         "Asthme bronchique",
    "Allergy":                  "Allergie",
    "Hypertension":             "Hypertension artérielle",
    "Diabetes":                 "Diabète type 2",
    "Urinary tract infection":  "Infection urinaire",
    "Gastroenteritis":          "Gastro-entérite",
    "Migraine":                 "Migraine",
    "Fungal infection":         "Infection fongique",
}

def translate_symptoms(symptoms_text: str) -> str:
    """Traduit les symptômes anglais en français médical."""
    symptoms = [s.strip() for s in symptoms_text.split(",")]
    translated = []
    for s in symptoms:
        s_clean = s.lower().strip().replace(" ", "_")
        fr = SYMPTOM_TRANSLATION.get(s_clean, s.replace("_", " "))
        translated.append(fr)
    return ", ".join(translated)

print("\n[1/4] Traduction du dataset Kaggle...")
kaggle_df = pd.read_csv(DATA_DIR / "dataset.csv")
symptom_cols = [c for c in kaggle_df.columns if "Symptom" in c]

def build_symptoms(row):
    syms = [
        str(s).strip().lower().replace(" ", "_")
        for s in row[symptom_cols]
        if str(s).strip() not in ["nan", ""]
    ]
    return ", ".join(syms)

kaggle_df["symptoms_raw"] = kaggle_df.apply(build_symptoms, axis=1)

# Filtrer sur les pathologies MG seulement
kaggle_mg = kaggle_df[kaggle_df["Disease"].isin(MG_PATHOLOGIES_KAGGLE.keys())].copy()
kaggle_mg["pathologie_fr"] = kaggle_mg["Disease"].map(MG_PATHOLOGIES_KAGGLE)
kaggle_mg["symptoms_fr"]   = kaggle_mg["symptoms_raw"].apply(translate_symptoms)

print(f"  Kaggle filtré : {len(kaggle_mg)} lignes, {kaggle_mg['pathologie_fr'].nunique()} pathologies MG")


# ── PARTIE 2 — Dataset from scratch français ───────────────────
print("\n[2/4] Construction du dataset from scratch (français)...")

# Variantes cliniques réalistes par pathologie
DATASET_FR_SCRATCH = {
    "Rhinopharyngite": [
        "rhinorrhée claire, éternuements, congestion nasale, légère fièvre, irritation pharyngée",
        "écoulement nasal, toux sèche, maux de gorge, fébricule 37.8°C",
        "nez bouché, éternuements fréquents, larmoiements, fatigue légère",
        "congestion nasale bilatérale, éternuements, céphalées légères, rhinorrhée",
        "rhume commun, écoulement nasal clair, toux légère, malaise général",
        "obstruction nasale, éternuements matinaux, légère irritation oculaire",
        "rhinorrhée, toux sèche nocturne, fébricule, irritation pharyngée légère",
        "nez qui coule, éternuements répétés, yeux qui piquent, légère fatigue",
    ],
    "Pneumonie": [
        "toux productive avec expectorations purulentes, fièvre 39°C, dyspnée, douleur thoracique",
        "fièvre élevée 38.5°C, toux grasse, difficultés respiratoires, fatigue intense",
        "expectorations jaunâtres, toux productive, fièvre, frissons, douleur pleurale",
        "toux avec crachats rouillés, fièvre 39.5°C, dyspnée d'effort, malaise général",
        "infection respiratoire basse, expectorations mucoïdes, hyperthermie, toux persistante",
        "fièvre élevée, toux productive abondante, essoufflement, douleur thoracique latérale",
        "pneumonie bactérienne, fièvre 40°C, expectorations purulentes, dyspnée au repos",
        "toux grasse productive, fébricule, fatigue, douleur à l'inspiration profonde",
    ],
    "Allergie": [
        "éternuements continus, larmoiements, prurit nasal, rhinorrhée claire",
        "urticaire prurigineuse, éruption cutanée, rougeur oculaire, œdème localisé",
        "rhinite allergique saisonnière, congestion nasale, yeux rouges et larmoyants",
        "prurit cutané diffus, éruption érythémateuse, éternuements, nez qui coule",
        "allergie printanière, éternuements, larmoiements, congestion nasale bilatérale",
        "réaction allergique, urticaire, prurit intense, rougeur cutanée, œdème",
        "rhinoconjonctivite allergique, éternuements répétés, yeux qui piquent, rhinorrhée",
        "allergie aux acariens, toux sèche nocturne, congestion nasale, prurit oculaire",
    ],
    "Hypertension artérielle": [
        "céphalées occipitales matinales, vertiges, bourdonnements d'oreilles, vision floue",
        "tension artérielle élevée, maux de tête, palpitations, fatigue",
        "hypertension essentielle, céphalées, épistaxis, vertiges positionnels",
        "pression artérielle élevée, douleur nucale, troubles visuels, palpitations",
        "HTA stade 2, céphalées matinales, bourdonnements, fatigue chronique",
        "hypertension, vision floue, maux de tête persistants, fatigue, vertiges",
        "tension artérielle 16/10, céphalées, palpitations, essoufflement à l'effort",
        "HTA non contrôlée, maux de tête intenses, nausées, troubles visuels",
    ],
    "Diabète type 2": [
        "polyurie, polydipsie, polyphagie, fatigue chronique, vision floue",
        "soif excessive, urines fréquentes, amaigrissement, fatigue, cicatrisation lente",
        "glycémie élevée, soif intense, mictions fréquentes, perte de poids inexpliquée",
        "hyperglycémie, polyurie nocturne, polydipsie, fatigue, paresthésies des extrémités",
        "diabète non équilibré, glycémie à jeun élevée, soif, fatigue, vision floue",
        "soif chronique, urinations fréquentes, faim excessive, amaigrissement progressif",
        "glycémie 2.5g/L, polyurie, polydipsie, asthénie, neuropathie périphérique",
        "hyperglycémie chronique, cicatrisation difficile, infections récurrentes, fatigue",
    ],
    "Infection urinaire": [
        "brûlures mictionnelles, pollakiurie, urines troubles, douleur sus-pubienne",
        "dysurie, mictions fréquentes et impérieuses, urines malodorantes, douleur pelvienne",
        "cystite aiguë, brûlures en urinant, pollakiurie, hématurie microscopique",
        "infection urinaire basse, dysurie, urines foncées, douleur sus-pubienne",
        "brûlures mictionnelles intenses, envie fréquente d'uriner, urines troubles et malodorantes",
        "cystite bactérienne, pollakiurie, dysurie, douleur pelvienne, légère fièvre",
        "infection vésicale, mictions douloureuses, urines purulentes, inconfort pelvien",
        "dysurie, pollakiurie, pyurie, douleur sus-pubienne, légère hyperthermie",
    ],
    "Gastro-entérite": [
        "diarrhée aqueuse, vomissements, nausées, douleurs abdominales crampoïdes, fièvre",
        "gastroentérite virale, diarrhée, vomissements répétés, douleurs abdominales",
        "nausées, vomissements, diarrhée profuse, crampes abdominales, déshydratation",
        "diarrhée aiguë, vomissements, fièvre 38°C, douleurs abdominales diffuses",
        "troubles digestifs aigus, vomissements, diarrhée liquide, crampes, asthénie",
        "gastro-entérite infectieuse, diarrhée, nausées, vomissements, fièvre légère",
        "diarrhée profuse, vomissements, douleurs épigastriques, fièvre, déshydratation",
        "syndrome gastro-intestinal, nausées, vomissements, diarrhée, crampes abdominales",
    ],
    "Migraine": [
        "céphalées unilatérales pulsatiles, photophobie, phonophobie, nausées, vomissements",
        "migraine avec aura visuelle, céphalées intenses, nausées, sensibilité lumière",
        "maux de tête unilatéraux pulsatiles, photophobie, phonophobie, vomissements",
        "crise migraineuse, douleur frontale intense, nausées, aura, photophobie",
        "céphalées migraineuses, douleur pulsatile unilatérale, nausées, phonophobie",
        "migraine chronique, céphalées invalidantes, photophobie, vomissements, aura",
        "douleur temporale pulsatile, photophobie, nausées, vomissements, asthénie",
        "céphalées intenses unilatérales, sensibilité lumière et son, nausées",
    ],
    "Grippe": [
        "fièvre élevée brutale 39-40°C, myalgies, arthralgies, céphalées, toux sèche",
        "syndrome grippal, hyperthermie, courbatures, fatigue intense, toux",
        "grippe saisonnière, fièvre soudaine, douleurs musculaires, maux de tête, toux sèche",
        "fièvre à 39.5°C, frissons, myalgies diffuses, fatigue, toux sèche irritative",
        "état grippal, hyperthermie brutale, céphalées, arthralgies, rhinorrhée légère",
        "syndrome pseudo-grippal, fièvre, courbatures généralisées, asthénie, toux",
        "grippe A, fièvre 40°C, myalgies intenses, céphalées, toux sèche, frissons",
        "influenza, hyperthermie, douleurs musculaires et articulaires, fatigue, toux",
    ],
    "Infection fongique": [
        "éruption cutanée érythémateuse, prurit intense, desquamation, lésions annulaires",
        "mycose cutanée, plaques rouges prurigineuses, démangeaisons, peau sèche",
        "dermatophytose, plaques squameuses, prurit, érythème, lésions circulaires",
        "candidose cutanée, rougeur, prurit intense, macération, lésions satellites",
        "teigne, plaques alopéciantes, squames, prurit du cuir chevelu",
        "mycose des ongles, ongles épaissis jaunâtres, friables, déformation unguéale",
        "pied d'athlète, prurit interdigital, fissures, desquamation, rougeur",
        "candidose buccale, enduit blanchâtre, brûlures buccales, dysphagie légère",
    ],
}

# Médicaments par pathologie avec dosages précis
MEDICAMENTS_MG = {
    "Rhinopharyngite": {
        "adaptés": [
            ("Paracétamol 1g", "1g", "3 fois par jour", 5, "Antipyrétique et antalgique de première intention pour la fièvre et les douleurs"),
            ("Ibuprofène 400mg", "400mg", "3 fois par jour", 5, "Anti-inflammatoire AINS pour fièvre et douleurs, à prendre avec repas"),
            ("Pseudoéphédrine 60mg", "60mg", "3 fois par jour", 5, "Décongestionnant nasal pour soulager l'obstruction nasale"),
            ("Loratadine 10mg", "10mg", "1 fois par jour", 7, "Antihistaminique non sédatif pour rhinorrhée et éternuements allergiques"),
            ("Spray nasal Nasonex", "2 pulvérisations", "2 fois par jour", 7, "Corticoïde local pour réduire l'inflammation nasale"),
        ],
        "inadaptés": [
            "Amoxicilline 500mg", "Metformine 500mg", "Amlodipine 5mg",
            "Insuline NPH", "Ciprofloxacine 500mg", "Losartan 50mg"
        ]
    },
    "Pneumonie": {
        "adaptés": [
            ("Amoxicilline 1g", "1g", "3 fois par jour", 7, "Antibiotique de première intention pour pneumonie communautaire à pneumocoque"),
            ("Azithromycine 500mg", "500mg", "1 fois par jour", 5, "Macrolide pour pneumonie atypique à Mycoplasme ou Chlamydia"),
            ("Lévofloxacine 500mg", "500mg", "1 fois par jour", 7, "Fluoroquinolone pour pneumonie sévère ou allergie aux bêtalactamines"),
            ("Amoxicilline-Acide clavulanique 1g", "1g", "2 fois par jour", 7, "Antibiotique à spectre élargi pour pneumonie avec facteurs de risque"),
            ("Paracétamol 1g", "1g", "3 fois par jour", 7, "Antipyrétique pour contrôle de la fièvre"),
        ],
        "inadaptés": [
            "Metformine 500mg", "Losartan 50mg", "Insuline NPH",
            "Amlodipine 5mg", "Sumatriptan 50mg", "Lopéramide 2mg"
        ]
    },
    "Allergie": {
        "adaptés": [
            ("Cétirizine 10mg", "10mg", "1 fois par jour", 14, "Antihistaminique H1 de 2ème génération non sédatif pour allergie"),
            ("Loratadine 10mg", "10mg", "1 fois par jour", 14, "Antihistaminique non sédatif pour rhinite allergique et urticaire"),
            ("Desloratadine 5mg", "5mg", "1 fois par jour", 14, "Antihistaminique actif métabolite de la loratadine, très bien toléré"),
            ("Prednisolone 20mg", "20mg", "1 fois par jour", 5, "Corticoïde oral pour allergie sévère, en cure courte"),
            ("Béclométasone spray nasal", "2 pulvérisations", "2 fois par jour", 30, "Corticoïde local pour rhinite allergique persistante"),
        ],
        "inadaptés": [
            "Amoxicilline 500mg", "Metformine 500mg", "Ramipril 5mg",
            "Insuline NPH", "Azithromycine 500mg", "Ciprofloxacine 500mg"
        ]
    },
    "Hypertension artérielle": {
        "adaptés": [
            ("Amlodipine 5mg", "5mg", "1 fois par jour", 30, "Inhibiteur calcique de référence pour HTA essentielle"),
            ("Ramipril 5mg", "5mg", "1 fois par jour", 30, "IEC de première intention pour HTA avec protection rénale"),
            ("Losartan 50mg", "50mg", "1 fois par jour", 30, "ARA II alternative aux IEC en cas d'intolérance à la toux"),
            ("Bisoprolol 5mg", "5mg", "1 fois par jour", 30, "Bêtabloquant cardiosélectif pour HTA avec tachycardie"),
            ("Hydrochlorothiazide 12.5mg", "12.5mg", "1 fois par jour", 30, "Diurétique thiazidique en association pour HTA résistante"),
        ],
        "inadaptés": [
            "Amoxicilline 500mg", "Cétirizine 10mg", "Metformine 500mg",
            "Fluconazole 150mg", "Azithromycine 500mg", "Lopéramide 2mg"
        ]
    },
    "Diabète type 2": {
        "adaptés": [
            ("Metformine 500mg", "500mg", "2 fois par jour", 30, "Biguanide de première intention pour diabète type 2 avec surpoids"),
            ("Metformine 1000mg", "1000mg", "2 fois par jour", 30, "Dose optimale de metformine pour contrôle glycémique"),
            ("Glibenclamide 5mg", "5mg", "1 fois par jour", 30, "Sulfamide hypoglycémiant pour diabète non contrôlé par metformine seule"),
            ("Sitagliptine 100mg", "100mg", "1 fois par jour", 30, "Inhibiteur DPP-4 en association pour améliorer le contrôle glycémique"),
            ("Empagliflozine 10mg", "10mg", "1 fois par jour", 30, "Inhibiteur SGLT-2 avec bénéfice cardiovasculaire et rénal"),
        ],
        "inadaptés": [
            "Amoxicilline 500mg", "Loratadine 10mg", "Amlodipine 5mg",
            "Azithromycine 500mg", "Sumatriptan 50mg", "Fluconazole 150mg"
        ]
    },
    "Infection urinaire": {
        "adaptés": [
            ("Fosfomycine 3g", "3g", "dose unique", 1, "Traitement minute de référence pour cystite aiguë non compliquée"),
            ("Nitrofurantoïne 50mg", "50mg", "3 fois par jour", 5, "Antibiotique urinaire pour cystite avec peu de résistances"),
            ("Pivmécillinam 400mg", "400mg", "2 fois par jour", 5, "Antibiotique de choix pour cystite simple selon SPILF"),
            ("Ciprofloxacine 500mg", "500mg", "2 fois par jour", 3, "Fluoroquinolone réservée aux formes compliquées ou en cas d'échec"),
            ("Cotrimoxazole 160/800mg", "1 comprimé", "2 fois par jour", 5, "Alternative si antibiogramme favorable pour cystite"),
        ],
        "inadaptés": [
            "Metformine 500mg", "Amlodipine 5mg", "Losartan 50mg",
            "Sumatriptan 50mg", "Loratadine 10mg", "Prednisolone 20mg"
        ]
    },
    "Gastro-entérite": {
        "adaptés": [
            ("Lopéramide 2mg", "2mg", "après chaque selle liquide", 3, "Ralentisseur du transit pour diarrhée aiguë de l'adulte"),
            ("Métoclopramide 10mg", "10mg", "3 fois par jour", 3, "Antiémétique pour nausées et vomissements"),
            ("SRO sachet", "1 sachet", "après chaque selle", 3, "Soluté de réhydratation orale pour prévenir la déshydratation"),
            ("Racécadotril 100mg", "100mg", "3 fois par jour", 3, "Antisécrétoire intestinal pour réduire la diarrhée"),
            ("Dompéridone 10mg", "10mg", "3 fois par jour", 3, "Antiémétique périphérique pour nausées et vomissements"),
        ],
        "inadaptés": [
            "Amoxicilline 500mg", "Metformine 500mg", "Amlodipine 5mg",
            "Ramipril 5mg", "Cétirizine 10mg", "Losartan 50mg"
        ]
    },
    "Migraine": {
        "adaptés": [
            ("Sumatriptan 50mg", "50mg", "à la demande", 1, "Triptan de référence pour traitement de la crise migraineuse"),
            ("Ibuprofène 400mg", "400mg", "à la demande", 1, "AINS efficace en début de crise migraineuse légère à modérée"),
            ("Paracétamol 1g", "1g", "à la demande", 1, "Antalgique de palier 1 pour migraine légère"),
            ("Rizatriptan 10mg", "10mg", "à la demande", 1, "Triptan à action rapide pour crise migraineuse modérée à sévère"),
            ("Naproxène sodique 550mg", "550mg", "à la demande", 1, "AINS à longue durée d'action pour migraine modérée"),
        ],
        "inadaptés": [
            "Amoxicilline 500mg", "Metformine 500mg", "Amlodipine 5mg",
            "Loratadine 10mg", "Ciprofloxacine 500mg", "Losartan 50mg"
        ]
    },
    "Grippe": {
        "adaptés": [
            ("Paracétamol 1g", "1g", "3 fois par jour", 5, "Antipyrétique et antalgique de référence pour syndrome grippal"),
            ("Ibuprofène 400mg", "400mg", "3 fois par jour", 5, "Anti-inflammatoire pour fièvre et douleurs grippales"),
            ("Oseltamivir 75mg", "75mg", "2 fois par jour", 5, "Antiviral antigrippaux pour formes sévères ou sujets à risque"),
            ("Vitamine C 1g", "1g", "1 fois par jour", 10, "Immunostimulant pour soutenir les défenses immunitaires"),
            ("Zinc 15mg", "15mg", "1 fois par jour", 10, "Oligo-élément pour réduire la durée du syndrome grippal"),
        ],
        "inadaptés": [
            "Amoxicilline 500mg", "Metformine 500mg", "Amlodipine 5mg",
            "Losartan 50mg", "Ciprofloxacine 500mg", "Fluconazole 150mg"
        ]
    },
    "Infection fongique": {
        "adaptés": [
            ("Fluconazole 150mg", "150mg", "dose unique", 1, "Antifongique azolé systémique pour candidose cutanée ou génitale"),
            ("Kétoconazole 200mg", "200mg", "1 fois par jour", 14, "Antifongique pour dermatophytose et candidose cutanée"),
            ("Clotrimazole crème 1%", "application locale", "2 fois par jour", 14, "Antifongique topique pour mycose cutanée superficielle"),
            ("Terbinafine 250mg", "250mg", "1 fois par jour", 14, "Antifongique de référence pour dermatophytose et onychomycose"),
            ("Miconazole crème 2%", "application locale", "2 fois par jour", 14, "Antifongique topique à large spectre pour mycoses cutanées"),
        ],
        "inadaptés": [
            "Amoxicilline 500mg", "Metformine 500mg", "Amlodipine 5mg",
            "Ramipril 5mg", "Sumatriptan 50mg", "Lopéramide 2mg"
        ]
    },
}

# Construction des exemples from scratch
rows_scratch = []
for pathologie, data in MEDICAMENTS_MG.items():
    symptomes_list = DATASET_FR_SCRATCH[pathologie]
    meds_adaptes   = data["adaptés"]
    meds_inadaptes = data["inadaptés"]

    for symptoms in symptomes_list:
        # Exemples positifs
        for med_name, dosage, freq, duree, justification in meds_adaptes:
            rows_scratch.append({
                "symptoms_text":   symptoms,
                "pathologie":      pathologie,
                "medicament":      med_name,
                "dosage":          dosage,
                "frequence":       freq,
                "duree_jours":     duree,
                "justification":   justification,
                "label_pertinence": 1,
                "source":          "scratch_fr"
            })

        # Exemples négatifs
        neg_sample = np.random.choice(meds_inadaptes, size=3, replace=False)
        for med_name in neg_sample:
            rows_scratch.append({
                "symptoms_text":   symptoms,
                "pathologie":      pathologie,
                "medicament":      med_name,
                "dosage":          "",
                "frequence":       "",
                "duree_jours":     0,
                "justification":   "",
                "label_pertinence": 0,
                "source":          "scratch_fr"
            })

df_scratch = pd.DataFrame(rows_scratch)
print(f"  Dataset scratch : {len(df_scratch)} exemples")


# ── PARTIE 3 — Dataset Kaggle traduit ─────────────────────────
print("\n[3/4] Fusion Kaggle traduit + scratch...")
rows_kaggle = []
for _, row in kaggle_mg.iterrows():
    pathologie = row["pathologie_fr"]
    symptoms_fr = row["symptoms_fr"]

    if pathologie not in MEDICAMENTS_MG:
        continue

    data = MEDICAMENTS_MG[pathologie]

    # Exemples positifs
    for med_name, dosage, freq, duree, justification in data["adaptés"]:
        rows_kaggle.append({
            "symptoms_text":    symptoms_fr,
            "pathologie":       pathologie,
            "medicament":       med_name,
            "dosage":           dosage,
            "frequence":        freq,
            "duree_jours":      duree,
            "justification":    justification,
            "label_pertinence": 1,
            "source":           "kaggle_fr"
        })

    # Exemples négatifs
    neg_sample = np.random.choice(data["inadaptés"], size=2, replace=False)
    for med_name in neg_sample:
        rows_kaggle.append({
            "symptoms_text":    symptoms_fr,
            "pathologie":       pathologie,
            "medicament":       med_name,
            "dosage":           "",
            "frequence":        "",
            "duree_jours":      0,
            "justification":    "",
            "label_pertinence": 0,
            "source":           "kaggle_fr"
        })

df_kaggle = pd.DataFrame(rows_kaggle)
print(f"  Dataset Kaggle traduit : {len(df_kaggle)} exemples")


# ── CORRECTION déséquilibre — augmentation pathologies sous-représentées ──
print("\n[3.5/4] Augmentation des pathologies sous-représentées...")

PATHOLOGIES_FAIBLES = ["Diabète type 2", "Grippe", "Hypertension artérielle"]

for pathologie in PATHOLOGIES_FAIBLES:
    symptomes_list = DATASET_FR_SCRATCH[pathologie]
    data = MEDICAMENTS_MG[pathologie]
    rows_aug = []

    # Génère 15 variantes supplémentaires par combinaison
    for _ in range(15):
        symptoms = np.random.choice(symptomes_list)
        for med_name, dosage, freq, duree, justification in data["adaptés"]:
            rows_aug.append({
                "symptoms_text":    symptoms,
                "pathologie":       pathologie,
                "medicament":       med_name,
                "dosage":           dosage,
                "frequence":        freq,
                "duree_jours":      duree,
                "justification":    justification,
                "label_pertinence": 1,
                "source":           "augmented_fr"
            })
        neg_sample = np.random.choice(data["inadaptés"], size=3, replace=False)
        for med_name in neg_sample:
            rows_aug.append({
                "symptoms_text":    symptoms,
                "pathologie":       pathologie,
                "medicament":       med_name,
                "dosage":           "",
                "frequence":        "",
                "duree_jours":      0,
                "justification":    "",
                "label_pertinence": 0,
                "source":           "augmented_fr"
            })

    df_aug = pd.DataFrame(rows_aug)
    df_kaggle = pd.concat([df_kaggle, df_aug], ignore_index=True)
    print(f"  {pathologie} : +{len(df_aug)} exemples")

# ── PARTIE 4 — Fusion et export ────────────────────────────────
print("\n[4/4] Fusion et export...")
df_final = pd.concat([df_scratch, df_kaggle], ignore_index=True)
df_final = df_final.sample(frac=1, random_state=42).reset_index(drop=True)

# Stats finales
print(f"\n{'='*65}")
print("RAPPORT FINAL DU DATASET")
print(f"{'='*65}")
print(f"  Total exemples     : {len(df_final)}")
print(f"  Pathologies        : {df_final['pathologie'].nunique()}")
print(f"  Médicaments        : {df_final['medicament'].nunique()}")
print(f"  Label 1 (adapté)   : {(df_final['label_pertinence']==1).sum()}")
print(f"  Label 0 (inadapté) : {(df_final['label_pertinence']==0).sum()}")
print(f"  Source scratch     : {(df_final['source']=='scratch_fr').sum()}")
print(f"  Source Kaggle FR   : {(df_final['source']=='kaggle_fr').sum()}")
print(f"\n  Distribution par pathologie :")
for path, count in df_final.groupby("pathologie")["label_pertinence"].count().items():
    print(f"    {path:<35} : {count}")

output = DATA_DIR / "medical_dataset_fr.csv"
df_final.to_csv(output, index=False)
print(f"\n  Dataset sauvegardé : {output}")
print(f"{'='*65}")
print("\nPhase dataset terminée ✅")
print("Lance maintenant : python train_drbert.py")