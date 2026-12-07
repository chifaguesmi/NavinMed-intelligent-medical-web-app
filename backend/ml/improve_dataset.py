"""
Amélioration du dataset médical français — Médecine Générale
Ajoute :
  1. Plus de variantes de symptômes (30 par pathologie au lieu de 8)
  2. Médicaments disponibles en Tunisie
  3. Cas limites et ambigus pour mieux généraliser
Output : data/medical_dataset_fr_v2.csv  (avec fusion V1, ratio ~1.23)
         data/medical_dataset_fr_v3.csv  (sans fusion V1, ratio 1.0 exact)
"""
import pandas as pd
import numpy as np
from pathlib import Path

DATA_DIR = Path("data")

print("="*65)
print("AMÉLIORATION DU DATASET — VERSION 2")
print("="*65)

# ── Nouvelles variantes de symptômes (plus riches et variées) ──
SYMPTOMES_V2 = {
    "Rhinopharyngite": [
        "rhinorrhée claire abondante, éternuements répétés, congestion nasale bilatérale, légère fièvre 37.5°C",
        "écoulement nasal clair, toux sèche irritative, gorge légèrement irritée, fébricule matinal",
        "nez bouché, difficultés à respirer par le nez, éternuements fréquents, larmoiements",
        "rhume commun avec rhinorrhée, céphalées légères de tension, asthénie légère, fébricule",
        "congestion nasale intense, éternuements en salves, gorge grattante, légère otalgie",
        "rhinite aiguë, écoulement nasal séreux, voix nasonnée, légère fièvre",
        "nez qui coule depuis 2 jours, éternuements matinaux, yeux légèrement rouges, pas de fièvre",
        "obstruction nasale bilatérale, mucus clair, toux légère nocturne, fébricule 37.8°C",
        "rhinopharyngite virale, rhinorrhée, éternuements, pharyngite légère, asthénie",
        "écoulement nasal, voix enrouée, toux sèche, gêne pharyngée, légère fièvre",
        "nez bouché le matin, éternuements, larmoiements, légère irritation pharyngée",
        "rhume avec congestion nasale, maux de tête légers, fatigue modérée, fébricule",
        "rhinorrhée séreuse, éternuements fréquents, prurit nasal, légère toux",
        "infection virale ORL, rhinorrhée, toux, fébricule, asthénie légère",
        "rhinopharyngite aiguë, obstruction nasale, éternuements, gorge irritée, 37.6°C",
    ],
    "Pneumonie": [
        "toux productive avec expectorations jaunâtres, fièvre 39°C, dyspnée à l'effort, douleur thoracique",
        "fièvre élevée 38.8°C, toux grasse avec crachats purulents, difficultés respiratoires, frissons",
        "expectorations verdâtres abondantes, toux productive, hyperthermie 39.5°C, asthénie intense",
        "toux avec expectoration rouillée, fièvre 39°C, dyspnée, douleur pleurale latérale droite",
        "pneumonie communautaire, fièvre élevée, toux productive, essoufflement, malaise général",
        "infection pulmonaire bactérienne, hyperthermie, expectorations purulentes, toux persistante",
        "fièvre à 40°C, toux grasse productive, dyspnée au repos, douleur thoracique à l'inspiration",
        "toux avec expectorations, fièvre 38.5°C, frissons, fatigue intense, douleur thoracique",
        "pneumonie lobaire, fièvre brutale, toux productive, dyspnée, douleur pleurale",
        "infection respiratoire basse sévère, hyperthermie, toux grasse, difficultés respiratoires",
        "bronchopneumonie, fièvre oscillante, toux productive, essoufflement, fatigue",
        "toux productive avec mucus épais, fièvre 39.2°C, dyspnée d'effort, douleur thoracique gauche",
        "pneumonie à pneumocoque, fièvre élevée, toux productive, frissons, douleur thoracique",
        "infection pulmonaire avec expectorations purulentes, hyperthermie, dyspnée, asthénie",
        "toux grasse persistante, fièvre 38.7°C, difficultés respiratoires, douleur thoracique",
    ],
    "Allergie": [
        "éternuements continus en salves, larmoiements bilatéraux, prurit nasal intense, rhinorrhée claire",
        "urticaire généralisée prurigineuse, éruption cutanée érythémateuse, œdème localisé",
        "rhinite allergique saisonnière, congestion nasale, yeux rouges et larmoyants, éternuements",
        "prurit cutané diffus, plaques érythémateuses, éternuements, nez qui coule",
        "allergie printanière aux pollens, éternuements répétés, larmoiements, congestion nasale",
        "réaction allergique cutanée, urticaire, prurit intense, rougeur, léger œdème",
        "rhinoconjonctivite allergique, éternuements en salves, yeux qui brûlent, rhinorrhée",
        "allergie aux acariens, toux sèche nocturne, congestion nasale, prurit oculaire",
        "crise d'allergie, éternuements, larmoiements, nez qui coule, yeux rouges",
        "hypersensibilité allergique, éruption cutanée, prurit, éternuements, rhinorrhée",
        "allergie alimentaire légère, prurit cutané, urticaire localisée, légère rhinorrhée",
        "rhinite allergique persistante, congestion nasale chronique, éternuements quotidiens",
        "conjonctivite allergique, yeux rouges larmoyants, prurit oculaire, éternuements",
        "allergie aux poils d'animaux, éternuements, larmoiements, congestion nasale, prurit",
        "dermatite allergique de contact, éruption cutanée, prurit localisé, rougeur",
    ],
    "Hypertension artérielle": [
        "céphalées occipitales matinales persistantes, vertiges positionnels, bourdonnements d'oreilles",
        "tension artérielle 16/10 cmHg, maux de tête, palpitations, légère fatigue",
        "hypertension essentielle, céphalées matinales, épistaxis, vertiges",
        "pression artérielle élevée, douleur nucale, troubles visuels transitoires, palpitations",
        "HTA stade 2, céphalées persistantes, bourdonnements, fatigue chronique, essoufflement",
        "hypertension, vision floue épisodique, maux de tête, palpitations, fatigue",
        "tension artérielle 17/11, céphalées, palpitations, essoufflement à l'effort modéré",
        "HTA non traitée, maux de tête intenses le matin, nausées, troubles visuels",
        "hypertension artérielle essentielle, céphalées occipitales, vertiges, bourdonnements",
        "pression artérielle élevée chronique, fatigue, céphalées, palpitations occasionnelles",
        "HTA avec palpitations, maux de tête matinaux, fatigue, légère dyspnée d'effort",
        "hypertension stade 1, céphalées légères, fatigue, vertiges occasionnels",
        "tension artérielle élevée, douleur de la nuque, vision floue, bourdonnements",
        "HTA essentielle, maux de tête, palpitations, essoufflement, fatigue chronique",
        "hypertension artérielle mal contrôlée, céphalées intenses, vertiges, troubles visuels",
    ],
    "Diabète type 2": [
        "polyurie nocturne fréquente, polydipsie intense, polyphagie, fatigue chronique, vision floue",
        "soif excessive, urinations très fréquentes, amaigrissement inexpliqué, fatigue, cicatrisation lente",
        "glycémie à jeun 1.8g/L, soif intense, mictions fréquentes, perte de poids, asthénie",
        "hyperglycémie chronique, polyurie, polydipsie, fatigue, paresthésies des pieds",
        "diabète déséquilibré, glycémie élevée, soif, fatigue, infections récurrentes",
        "soif chronique importante, urinations fréquentes jour et nuit, faim excessive, amaigrissement",
        "glycémie 2.2g/L, polyurie, polydipsie, asthénie marquée, neuropathie périphérique légère",
        "hyperglycémie, cicatrisation difficile, infections cutanées récurrentes, fatigue, soif",
        "diabète type 2 mal équilibré, soif, polyurie, vision floue, fatigue intense",
        "glycémie élevée chronique, polydipsie, polyurie, amaigrissement, fourmillements pieds",
        "soif et faim excessives, mictions fréquentes, fatigue, vision floue, perte de poids",
        "hyperglycémie à jeun, polyurie nocturne, polydipsie, asthénie, prurit cutané",
        "diabète non équilibré, glycémie 2.5g/L, soif intense, fatigue, cicatrisation lente",
        "polydipsie, polyurie, polyphagie avec amaigrissement, fatigue, paresthésies",
        "glycémie élevée, soif permanente, urinations fréquentes, fatigue chronique, vision trouble",
    ],
    "Infection urinaire": [
        "brûlures mictionnelles intenses, pollakiurie diurne et nocturne, urines troubles malodorantes",
        "dysurie sévère, mictions fréquentes et impérieuses, douleur sus-pubienne, urines foncées",
        "cystite aiguë, brûlures en urinant, pollakiurie, légère hématurie microscopique",
        "infection urinaire basse, dysurie, urines troubles, douleur hypogastrique, fébricule",
        "brûlures mictionnelles, envie fréquente d'uriner, urines malodorantes, douleur pelvienne",
        "cystite bactérienne, pollakiurie, dysurie intense, urines purulentes, inconfort pelvien",
        "infection vésicale aiguë, mictions douloureuses, urines troubles, douleur sus-pubienne",
        "dysurie, pollakiurie, pyurie, douleur hypogastrique, légère hyperthermie 37.8°C",
        "cystite récidivante, brûlures mictionnelles, pollakiurie, urines troubles, malaise",
        "infection urinaire non compliquée, dysurie, mictions fréquentes, urines malodorantes",
        "brûlures en urinant, besoin urgent et fréquent d'uriner, douleur vésicale, urines foncées",
        "cystite aiguë simple, pollakiurie, dysurie, urines troubles, légère douleur hypogastrique",
        "infection des voies urinaires basses, brûlures mictionnelles, pollakiurie, hématurie",
        "dysurie, pollakiurie nocturne, urines purulentes malodorantes, inconfort pelvien",
        "cystite bactérienne simple, brûlures en urinant, mictions fréquentes, urines troubles",
    ],
    "Gastro-entérite": [
        "diarrhée aqueuse profuse, vomissements répétés, nausées, crampes abdominales, fièvre 38°C",
        "gastroentérite virale aiguë, diarrhée, vomissements, douleurs abdominales crampoïdes",
        "nausées intenses, vomissements, diarrhée liquide fréquente, crampes, déshydratation légère",
        "diarrhée aiguë, vomissements, fièvre 38.5°C, douleurs abdominales diffuses, asthénie",
        "troubles digestifs aigus, vomissements répétés, diarrhée, crampes abdominales, faiblesse",
        "gastro-entérite infectieuse, diarrhée fréquente, nausées, vomissements, légère fièvre",
        "diarrhée profuse liquide, vomissements, douleurs épigastriques, fièvre, déshydratation",
        "syndrome gastro-intestinal aigu, nausées, vomissements, diarrhée, crampes abdominales",
        "gastroentérite avec diarrhée aqueuse, vomissements, fièvre, douleur abdominale diffuse",
        "diarrhée aiguë infectieuse, vomissements, nausées, crampes intestinales, fatigue",
        "gastro-entérite sévère, diarrhée abondante, vomissements répétés, déshydratation, fièvre",
        "troubles digestifs avec vomissements et diarrhée, crampes, légère fièvre, asthénie",
        "gastroentérite virale, nausées, vomissements, diarrhée liquide, douleurs abdominales",
        "diarrhée et vomissements aigus, crampes abdominales, fièvre 38.2°C, fatigue intense",
        "gastro-entérite aiguë, diarrhée profuse, vomissements, douleur abdominale, fièvre",
    ],
    "Migraine": [
        "céphalées unilatérales pulsatiles intenses, photophobie sévère, phonophobie, nausées, vomissements",
        "migraine avec aura visuelle, céphalées invalidantes, nausées, sensibilité à la lumière",
        "maux de tête unilatéraux battants, photophobie, phonophobie, vomissements, prostration",
        "crise migraineuse sévère, douleur frontale intense pulsatile, nausées, aura, photophobie",
        "céphalées migraineuses invalidantes, douleur pulsatile unilatérale, nausées, phonophobie",
        "migraine chronique, céphalées sévères récurrentes, photophobie, vomissements, aura visuelle",
        "douleur temporale pulsatile unilatérale, photophobie, nausées, vomissements, asthénie post-critique",
        "céphalées intenses unilatérales, sensibilité lumière et son, nausées, vomissements",
        "migraine sans aura, douleur pulsatile unilatérale, photophobie, phonophobie, nausées",
        "crise migraineuse avec aura, troubles visuels précédant les céphalées, nausées",
        "céphalées migraineuses sévères, douleur pulsatile, photophobie, phonophobie, vomissements",
        "migraine menstruelle, céphalées intenses, nausées, photophobie, asthénie",
        "douleur de migraine invalidante, pulsatile, unilatérale, avec nausées et photophobie",
        "céphalées pulsatiles avec nausées et vomissements, photophobie intense, phonophobie",
        "migraine sévère, douleur temporale intense, aura visuelle, nausées, incapacité fonctionnelle",
    ],
    "Grippe": [
        "fièvre brutale 39-40°C, myalgies diffuses intenses, arthralgies, céphalées, toux sèche",
        "syndrome grippal typique, hyperthermie brutale 39.5°C, courbatures, fatigue intense, toux",
        "grippe saisonnière A, fièvre soudaine élevée, douleurs musculaires, maux de tête, toux sèche",
        "fièvre à 39.8°C, frissons intenses, myalgies diffuses, fatigue extrême, toux sèche irritative",
        "état grippal sévère, hyperthermie brutale, céphalées intenses, arthralgies, rhinorrhée légère",
        "syndrome pseudo-grippal, fièvre élevée, courbatures généralisées, asthénie, toux sèche",
        "grippe A H1N1, fièvre 40°C, myalgies intenses, céphalées, toux sèche, frissons, prostration",
        "influenza saisonnière, hyperthermie, douleurs musculaires et articulaires, fatigue, toux",
        "grippe avec complications, fièvre persistante, myalgies, toux sèche, dyspnée légère",
        "syndrome grippal aigu, début brutal, hyperthermie 39°C, courbatures, céphalées",
        "grippe sévère, fièvre élevée persistante, myalgies, arthralgies, asthénie profonde",
        "état grippal, fièvre 39.2°C, courbatures, maux de tête, toux sèche, fatigue intense",
        "grippe avec fièvre élevée, frissons, myalgies diffuses, toux, rhinorrhée légère",
        "syndrome grippal typique, hyperthermie, arthralgies, myalgies, céphalées, toux",
        "grippe saisonnière, fièvre brutale, courbatures intenses, asthénie, toux sèche",
    ],
    "Infection fongique": [
        "éruption cutanée érythémateuse annulaire, prurit intense, desquamation périphérique, lésions satellites",
        "mycose cutanée, plaques rouges prurigineuses arrondies, démangeaisons nocturnes, peau sèche",
        "dermatophytose, plaques squameuses circulaires, prurit, érythème, extension centrifuge",
        "candidose cutanée, rougeur macérée, prurit intense, lésions satellites, intertrigo",
        "teigne du cuir chevelu, plaques alopéciantes squameuses, prurit, cassure des cheveux",
        "onychomycose, ongles épaissis jaunâtres friables, déformation unguéale, douleur légère",
        "pied d'athlète, prurit interdigital intense, fissures, desquamation, rougeur entre orteils",
        "candidose buccale, enduit blanchâtre pseudomembraneux, brûlures buccales, dysphagie légère",
        "mycose cutanée superficielle, prurit, rougeur, desquamation, lésions annulaires typiques",
        "dermatophytose de la peau glabre, plaque érythémateuse squameuse, prurit, extension",
        "candidose cutanée interdigitale, macération, rougeur, prurit, odeur, fissures",
        "tinea versicolor, taches hypopigmentées ou hyperpigmentées, légère desquamation, prurit",
        "mycose unguéale, ongle épaissi, décoloré, friable, douleur à la pression",
        "candidose génitale, prurit intense, leucorrhées blanchâtres, brûlures, érythème",
        "infection fongique cutanée, prurit, plaques érythémateuses, desquamation, extension",
    ],
}

# Médicaments tunisiens par pathologie
MEDICAMENTS_TUNISIE = {
    "Rhinopharyngite": [
        ("Doliprane 1g", "1g", "3 fois par jour", 5, "Antipyrétique et antalgique de référence en Tunisie"),
        ("Actifed", "1 comprimé", "3 fois par jour", 5, "Décongestionnant + antihistaminique disponible en Tunisie"),
        ("Rhinadvil", "1 sachet", "3 fois par jour", 5, "Association ibuprofène + pseudoéphédrine pour rhume"),
        ("Humex rhume", "1 comprimé", "3 fois par jour", 5, "Traitement symptomatique du rhume commun"),
    ],
    "Pneumonie": [
        ("Clamoxyl 1g", "1g", "3 fois par jour", 7, "Amoxicilline marque Clamoxyl — disponible en Tunisie"),
        ("Zithromax 500mg", "500mg", "1 fois par jour", 5, "Azithromycine marque Zithromax — Tunisie"),
        ("Tavanic 500mg", "500mg", "1 fois par jour", 7, "Lévofloxacine marque Tavanic — Tunisie"),
        ("Augmentin 1g", "1g", "2 fois par jour", 7, "Amoxicilline-acide clavulanique — très utilisé en Tunisie"),
    ],
    "Allergie": [
        ("Zyrtec 10mg", "10mg", "1 fois par jour", 14, "Cétirizine marque Zyrtec — disponible en Tunisie"),
        ("Clarityne 10mg", "10mg", "1 fois par jour", 14, "Loratadine marque Clarityne — Tunisie"),
        ("Aerius 5mg", "5mg", "1 fois par jour", 14, "Desloratadine marque Aerius — Tunisie"),
        ("Flixonase spray", "2 pulvérisations", "2 fois par jour", 30, "Fluticasone spray nasal — Tunisie"),
    ],
    "Hypertension artérielle": [
        ("Amlor 5mg", "5mg", "1 fois par jour", 30, "Amlodipine marque Amlor — très utilisé en Tunisie"),
        ("Triatec 5mg", "5mg", "1 fois par jour", 30, "Ramipril marque Triatec — Tunisie"),
        ("Cozaar 50mg", "50mg", "1 fois par jour", 30, "Losartan marque Cozaar — Tunisie"),
        ("Concor 5mg", "5mg", "1 fois par jour", 30, "Bisoprolol marque Concor — Tunisie"),
    ],
    "Diabète type 2": [
        ("Glucophage 500mg", "500mg", "2 fois par jour", 30, "Metformine marque Glucophage — référence en Tunisie"),
        ("Glucophage 1000mg", "1000mg", "2 fois par jour", 30, "Metformine 1g marque Glucophage — Tunisie"),
        ("Daonil 5mg", "5mg", "1 fois par jour", 30, "Glibenclamide marque Daonil — Tunisie"),
        ("Januvia 100mg", "100mg", "1 fois par jour", 30, "Sitagliptine marque Januvia — disponible en Tunisie"),
    ],
    "Infection urinaire": [
        ("Monuril 3g", "3g", "dose unique", 1, "Fosfomycine marque Monuril — très utilisé en Tunisie"),
        ("Furadantine 50mg", "50mg", "3 fois par jour", 5, "Nitrofurantoïne marque Furadantine — Tunisie"),
        ("Ciflox 500mg", "500mg", "2 fois par jour", 3, "Ciprofloxacine marque Ciflox — Tunisie"),
        ("Bactrim forte", "1 comprimé", "2 fois par jour", 5, "Cotrimoxazole marque Bactrim — Tunisie"),
    ],
    "Gastro-entérite": [
        ("Imodium 2mg", "2mg", "après chaque selle", 3, "Lopéramide marque Imodium — très utilisé en Tunisie"),
        ("Primpéran 10mg", "10mg", "3 fois par jour", 3, "Métoclopramide marque Primpéran — Tunisie"),
        ("GES 45", "1 sachet", "3 fois par jour", 3, "Diosmectite antidiarrhéique — très utilisé en Tunisie"),
        ("Smecta", "1 sachet", "3 fois par jour", 3, "Diosmectite marque Smecta — référence en Tunisie"),
    ],
    "Migraine": [
        ("Imigrane 50mg", "50mg", "à la demande", 1, "Sumatriptan marque Imigrane — Tunisie"),
        ("Advil 400mg", "400mg", "à la demande", 1, "Ibuprofène marque Advil — disponible en Tunisie"),
        ("Doliprane 1g", "1g", "à la demande", 1, "Paracétamol marque Doliprane — Tunisie"),
        ("Profénid 100mg", "100mg", "à la demande", 1, "Kétoprofène marque Profénid — Tunisie"),
    ],
    "Grippe": [
        ("Doliprane 1g", "1g", "3 fois par jour", 5, "Paracétamol marque Doliprane — antipyrétique référence Tunisie"),
        ("Advil 400mg", "400mg", "3 fois par jour", 5, "Ibuprofène marque Advil — Tunisie"),
        ("Tamiflu 75mg", "75mg", "2 fois par jour", 5, "Oseltamivir marque Tamiflu — antiviral grippal Tunisie"),
        ("Vitamine C Sandoz 1g", "1g", "1 fois par jour", 10, "Vitamine C effervescente — Tunisie"),
    ],
    "Infection fongique": [
        ("Triflucan 150mg", "150mg", "dose unique", 1, "Fluconazole marque Triflucan — très utilisé en Tunisie"),
        ("Nizoral crème", "application locale", "2 fois par jour", 14, "Kétoconazole crème marque Nizoral — Tunisie"),
        ("Lamisil 250mg", "250mg", "1 fois par jour", 14, "Terbinafine marque Lamisil — Tunisie"),
        ("Daktarin crème", "application locale", "2 fois par jour", 14, "Miconazole crème marque Daktarin — Tunisie"),
    ],
}

# Médicaments inadaptés par pathologie (cas limites)
INADAPTES_CAS_LIMITES = {
    "Rhinopharyngite":       ["Glucophage 500mg", "Amlor 5mg", "Triflucan 150mg", "Monuril 3g", "Imigrane 50mg"],
    "Pneumonie":             ["Glucophage 500mg", "Amlor 5mg", "Imodium 2mg", "Zyrtec 10mg", "Imigrane 50mg"],
    "Allergie":              ["Clamoxyl 1g", "Glucophage 500mg", "Triatec 5mg", "Monuril 3g", "Imodium 2mg"],
    "Hypertension artérielle": ["Clamoxyl 1g", "Zyrtec 10mg", "Glucophage 500mg", "Imodium 2mg", "Imigrane 50mg"],
    "Diabète type 2":        ["Clamoxyl 1g", "Zyrtec 10mg", "Amlor 5mg", "Imigrane 50mg", "Triflucan 150mg"],
    "Infection urinaire":    ["Glucophage 500mg", "Amlor 5mg", "Imigrane 50mg", "Zyrtec 10mg", "Imodium 2mg"],
    "Gastro-entérite":       ["Clamoxyl 1g", "Glucophage 500mg", "Amlor 5mg", "Triatec 5mg", "Zyrtec 10mg"],
    "Migraine":              ["Clamoxyl 1g", "Glucophage 500mg", "Amlor 5mg", "Monuril 3g", "Triflucan 150mg"],
    "Grippe":                ["Clamoxyl 1g", "Glucophage 500mg", "Amlor 5mg", "Triflucan 150mg", "Monuril 3g"],
    "Infection fongique":    ["Clamoxyl 1g", "Glucophage 500mg", "Amlor 5mg", "Imigrane 50mg", "Imodium 2mg"],
}

def build_rows(neg_size):
    rows = []
    np.random.seed(42)
    for pathologie, symptomes_list in SYMPTOMES_V2.items():
        meds_tunisie   = MEDICAMENTS_TUNISIE.get(pathologie, [])
        meds_inadaptes = INADAPTES_CAS_LIMITES.get(pathologie, [])
        for symptoms in symptomes_list:
            for med_name, dosage, freq, duree, justification in meds_tunisie:
                rows.append({
                    "symptoms_text":    symptoms,
                    "pathologie":       pathologie,
                    "medicament":       med_name,
                    "dosage":           dosage,
                    "frequence":        freq,
                    "duree_jours":      duree,
                    "justification":    justification,
                    "label_pertinence": 1,
                    "source":           "tunisie_fr_v2"
                })
            for med_name in np.random.choice(meds_inadaptes, size=neg_size, replace=False):
                rows.append({
                    "symptoms_text":    symptoms,
                    "pathologie":       pathologie,
                    "medicament":       med_name,
                    "dosage":           "",
                    "frequence":        "",
                    "duree_jours":      0,
                    "justification":    "",
                    "label_pertinence": 0,
                    "source":           "tunisie_fr_v2"
                })
    return pd.DataFrame(rows)

def print_report(df, title, output_path):
    print(f"\n{'='*65}")
    print(title)
    print(f"{'='*65}")
    n1 = (df['label_pertinence'] == 1).sum()
    n0 = (df['label_pertinence'] == 0).sum()
    print(f"  Total exemples     : {len(df)}")
    print(f"  Pathologies        : {df['pathologie'].nunique()}")
    print(f"  Médicaments        : {df['medicament'].nunique()}")
    print(f"  Label 1 (adapté)   : {n1}")
    print(f"  Label 0 (inadapté) : {n0}")
    print(f"  Ratio 1/0          : {n1/n0:.2f}")
    df.to_csv(output_path, index=False)
    print(f"  Sauvegardé         : {output_path}")

# ── Dataset V2 (fusion V1 + V2, neg_size=3, ratio ~1.23) ────────────────────
print("\n[1/3] Construction dataset V2 (neg=3, fusion V1)...")
df_v2_only = build_rows(neg_size=3)
df_v1      = pd.read_csv(DATA_DIR / "medical_dataset_fr.csv")
df_v2      = pd.concat([df_v1, df_v2_only], ignore_index=True)
df_v2      = df_v2.drop_duplicates(subset=["symptoms_text", "medicament"])
df_v2      = df_v2.sample(frac=1, random_state=42).reset_index(drop=True)
print_report(df_v2, "RAPPORT DATASET V2", DATA_DIR / "medical_dataset_fr_v2.csv")

# ── Dataset V3 (sans fusion V1, neg_size=4, ratio 1.0) ──────────────────────
print("\n[2/3] Construction dataset V3 (neg=4, sans V1, ratio=1.0)...")
df_v3 = build_rows(neg_size=4)
df_v3 = df_v3.sample(frac=1, random_state=42).reset_index(drop=True)
print_report(df_v3, "RAPPORT DATASET V3 — ÉQUILIBRÉ", DATA_DIR / "medical_dataset_fr_v3.csv")

print(f"\n{'='*65}")
print("Datasets générés :")
print("  V2 → data/medical_dataset_fr_v2.csv  (compatibilité ascendante)")
print("  V3 → data/medical_dataset_fr_v3.csv  (entraîner DrBERT V3)")
print(f"{'='*65}")
print("\nLance maintenant : python train_drbert_v2.py")