"""
test_auth.py
============
Test complet du module authentification NavinMed.

Couvre les 10 endpoints :
  1. POST   /register          → Inscription DOCTEUR
  2. POST   /register          → Inscription ASSISTANT
  3. POST   /login             → Connexion
  4. GET    /me                → Profil protégé
  5. PUT    /me                → Modifier profil
  6. POST   /change-password   → Changer mot de passe
  7. POST   /refresh           → Renouveler token
  8. POST   /forgot-password   → Mot de passe oublié
  9. POST   /reset-password    → Réinitialiser mot de passe
  10. DELETE /me               → Supprimer compte

+ Tests négatifs (erreurs attendues)

Usage :
  cd backend
  .\\venv\\Scripts\\Activate.ps1
  python test_auth.py
"""

import requests
import uuid
import sys

BASE = "http://127.0.0.1:8000/api/v1/auth"

# Générer des données uniques pour éviter les conflits
UNIQUE = uuid.uuid4().hex[:8]
DOCTEUR_EMAIL = f"test.docteur.{UNIQUE}@test.com"
ASSISTANT_EMAIL = f"test.assistant.{UNIQUE}@test.com"
PASSWORD = "TestSecure123!"
NEW_PASSWORD = "NewSecure456!"

passed = 0
failed = 0


def test(name, condition, detail=""):
    global passed, failed
    if condition:
        passed += 1
        print(f"  [PASS] {name}")
    else:
        failed += 1
        print(f"  [FAIL] {name} — {detail}")


def section(title):
    print(f"\n{'='*60}")
    print(f"  {title}")
    print(f"{'='*60}")


# ═══════════════════════════════════════════════════════════════════════════════
#  1. INSCRIPTION DOCTEUR
# ═══════════════════════════════════════════════════════════════════════════════
section("1. POST /register — Inscription DOCTEUR")

r = requests.post(f"{BASE}/register", json={
    "nom": "Dupont",
    "prenom": "Jean",
    "email": DOCTEUR_EMAIL,
    "mot_de_passe": PASSWORD,
    "role": "DOCTEUR",
    "specialite": "Cardiologie",
    "rpps": f"RPPS{UNIQUE}",
    "hopital": "CHU Test",
    "addresse": "1 rue Test",
    "telephone": "+33600000000",
    "ordre": f"ORD-{UNIQUE}",
    "experience": 5,
    "description": "Médecin test"
})
test("Status 201", r.status_code == 201, f"got {r.status_code}: {r.text}")
if r.status_code == 201:
    data = r.json()
    DOCTEUR_ID = data.get("user_id")
    test("user_id présent", bool(DOCTEUR_ID))
    test("email correct", data.get("email") == DOCTEUR_EMAIL)
    test("role = docteur", data.get("role") == "docteur")
    test("message présent", "succès" in data.get("message", "").lower())

# ── Test négatif : email déjà pris
r2 = requests.post(f"{BASE}/register", json={
    "nom": "Dupont", "prenom": "Jean", "email": DOCTEUR_EMAIL,
    "mot_de_passe": PASSWORD, "role": "DOCTEUR",
    "specialite": "Cardio", "rpps": f"RPPS2{UNIQUE}",
    "hopital": "CHU", "addresse": "Addr", "telephone": "+33611111111",
    "ordre": f"ORD2-{UNIQUE}", "experience": 3,
})
test("Email dupliqué → 409", r2.status_code == 409, f"got {r2.status_code}")

# ── Test négatif : mot de passe trop court
r3 = requests.post(f"{BASE}/register", json={
    "nom": "X", "prenom": "Y", "email": f"short.{UNIQUE}@test.com",
    "mot_de_passe": "123", "role": "DOCTEUR",
    "specialite": "Cardio", "rpps": f"RPPS3{UNIQUE}",
    "hopital": "CHU", "addresse": "Addr", "telephone": "+33622222222",
    "ordre": f"ORD3-{UNIQUE}", "experience": 1,
})
test("Mot de passe court → 422", r3.status_code == 422, f"got {r3.status_code}")

# ── Test négatif : champ obligatoire manquant (RPPS)
r4 = requests.post(f"{BASE}/register", json={
    "nom": "X", "prenom": "Y", "email": f"norpps.{UNIQUE}@test.com",
    "mot_de_passe": PASSWORD, "role": "DOCTEUR",
    "specialite": "Cardio",
    # rpps manquant
    "hopital": "CHU", "addresse": "Addr", "telephone": "+33633333333",
    "ordre": f"ORD4-{UNIQUE}", "experience": 1,
})
test("RPPS manquant → 422", r4.status_code == 422, f"got {r4.status_code}")

# ── Test négatif : rôle invalide
r5 = requests.post(f"{BASE}/register", json={
    "nom": "X", "prenom": "Y", "email": f"badrole.{UNIQUE}@test.com",
    "mot_de_passe": PASSWORD, "role": "INVALID",
})
test("Rôle invalide → 422", r5.status_code == 422, f"got {r5.status_code}")


# ═══════════════════════════════════════════════════════════════════════════════
#  2. INSCRIPTION ASSISTANT
# ═══════════════════════════════════════════════════════════════════════════════
section("2. POST /register — Inscription ASSISTANT")

r = requests.post(f"{BASE}/register", json={
    "nom": "Martin",
    "prenom": "Sophie",
    "email": ASSISTANT_EMAIL,
    "mot_de_passe": PASSWORD,
    "role": "ASSISTANT",
    "specialite": "Aide cardiologie",
})
test("Status 201", r.status_code == 201, f"got {r.status_code}: {r.text}")
if r.status_code == 201:
    data = r.json()
    ASSISTANT_ID = data.get("user_id")
    test("user_id présent", bool(ASSISTANT_ID))
    test("role = assistant", data.get("role") == "assistant")


# ═══════════════════════════════════════════════════════════════════════════════
#  3. CONNEXION
# ═══════════════════════════════════════════════════════════════════════════════
section("3. POST /login — Connexion")

# ── Connexion docteur
r = requests.post(f"{BASE}/login", json={
    "username": DOCTEUR_EMAIL,
    "password": PASSWORD,
})
test("Status 200", r.status_code == 200, f"got {r.status_code}: {r.text}")
tokens = {}
if r.status_code == 200:
    tokens = r.json()
    test("access_token présent", bool(tokens.get("access_token")))
    test("refresh_token présent", bool(tokens.get("refresh_token")))
    test("token_type = bearer", tokens.get("token_type") == "bearer")
    test("expires_in > 0", (tokens.get("expires_in") or 0) > 0)
    test("role = docteur", tokens.get("role") == "docteur")

# ── Connexion assistant
r_asst = requests.post(f"{BASE}/login", json={
    "username": ASSISTANT_EMAIL,
    "password": PASSWORD,
})
test("Assistant login → 200", r_asst.status_code == 200, f"got {r_asst.status_code}")
asst_tokens = r_asst.json() if r_asst.status_code == 200 else {}

# ── Test négatif : mauvais mot de passe
r_bad = requests.post(f"{BASE}/login", json={
    "username": DOCTEUR_EMAIL,
    "password": "WrongPassword123",
})
test("Mauvais mdp → 401", r_bad.status_code == 401, f"got {r_bad.status_code}")

# ── Test négatif : email inexistant
r_nouser = requests.post(f"{BASE}/login", json={
    "username": "inexistant@test.com",
    "password": PASSWORD,
})
test("Email inexistant → 401", r_nouser.status_code == 401, f"got {r_nouser.status_code}")


# ═══════════════════════════════════════════════════════════════════════════════
#  4. PROFIL (GET /me)
# ═══════════════════════════════════════════════════════════════════════════════
section("4. GET /me — Mon profil")

ACCESS = tokens.get("access_token", "")
HEADERS = {"Authorization": f"Bearer {ACCESS}"}

r = requests.get(f"{BASE}/me", headers=HEADERS)
test("Status 200", r.status_code == 200, f"got {r.status_code}: {r.text}")
if r.status_code == 200:
    me = r.json()
    test("email correct", me.get("email") == DOCTEUR_EMAIL)
    test("nom = Dupont", me.get("nom") == "Dupont")
    test("prenom = Jean", me.get("prenom") == "Jean")
    test("role = docteur", me.get("role") == "docteur")

# ── Test négatif : sans token
r_notoken = requests.get(f"{BASE}/me")
test("Sans token → 401", r_notoken.status_code == 401, f"got {r_notoken.status_code}")

# ── Test négatif : token invalide
r_badtoken = requests.get(f"{BASE}/me", headers={"Authorization": "Bearer invalid.token.here"})
test("Token invalide → 401", r_badtoken.status_code == 401, f"got {r_badtoken.status_code}")


# ═══════════════════════════════════════════════════════════════════════════════
#  5. MODIFIER PROFIL (PUT /me)
# ═══════════════════════════════════════════════════════════════════════════════
section("5. PUT /me — Modifier profil")

r = requests.put(f"{BASE}/me", headers=HEADERS, json={
    "nom": "DupontModifié",
    "prenom": "JeanPierre",
    "hopital": "Hôpital Nouveau",
})
test("Status 200", r.status_code == 200, f"got {r.status_code}: {r.text}")
if r.status_code == 200:
    updated = r.json()
    test("nom modifié", updated.get("nom") == "DupontModifié")
    test("prenom modifié", updated.get("prenom") == "JeanPierre")
    test("message succès", "succès" in updated.get("message", "").lower())

# Vérifier via GET /me
r_check = requests.get(f"{BASE}/me", headers=HEADERS)
if r_check.status_code == 200:
    me2 = r_check.json()
    test("GET /me confirme nom", me2.get("nom") == "DupontModifié")
    test("GET /me confirme prenom", me2.get("prenom") == "JeanPierre")


# ═══════════════════════════════════════════════════════════════════════════════
#  6. CHANGER MOT DE PASSE
# ═══════════════════════════════════════════════════════════════════════════════
section("6. POST /change-password — Changer mot de passe")

r = requests.post(f"{BASE}/change-password", headers=HEADERS, json={
    "ancien_mot_de_passe": PASSWORD,
    "nouveau_mot_de_passe": NEW_PASSWORD,
    "confirmation": NEW_PASSWORD,
})
test("Status 200", r.status_code == 200, f"got {r.status_code}: {r.text}")
if r.status_code == 200:
    test("message succès", "succès" in r.json().get("message", "").lower())

# Vérifier que l'ancien mdp ne marche plus
r_old = requests.post(f"{BASE}/login", json={
    "username": DOCTEUR_EMAIL,
    "password": PASSWORD,
})
test("Ancien mdp → 401", r_old.status_code == 401, f"got {r_old.status_code}")

# Vérifier que le nouveau mdp fonctionne
r_new = requests.post(f"{BASE}/login", json={
    "username": DOCTEUR_EMAIL,
    "password": NEW_PASSWORD,
})
test("Nouveau mdp → 200", r_new.status_code == 200, f"got {r_new.status_code}")
if r_new.status_code == 200:
    tokens = r_new.json()
    ACCESS = tokens["access_token"]
    HEADERS = {"Authorization": f"Bearer {ACCESS}"}

# ── Test négatif : ancien mdp incorrect
r_wrong = requests.post(f"{BASE}/change-password", headers=HEADERS, json={
    "ancien_mot_de_passe": "TotallyWrong123",
    "nouveau_mot_de_passe": "Whatever12345",
    "confirmation": "Whatever12345",
})
test("Ancien mdp faux → 401", r_wrong.status_code == 401, f"got {r_wrong.status_code}")

# ── Test négatif : confirmation ne correspond pas
r_mismatch = requests.post(f"{BASE}/change-password", headers=HEADERS, json={
    "ancien_mot_de_passe": NEW_PASSWORD,
    "nouveau_mot_de_passe": "AbcDef12345!",
    "confirmation": "Different12345!",
})
test("Mismatch confirmation → 422", r_mismatch.status_code == 422, f"got {r_mismatch.status_code}")


# ═══════════════════════════════════════════════════════════════════════════════
#  7. REFRESH TOKEN
# ═══════════════════════════════════════════════════════════════════════════════
section("7. POST /refresh — Renouveler token")

REFRESH = tokens.get("refresh_token", "")
r = requests.post(f"{BASE}/refresh", json={"refresh_token": REFRESH})
test("Status 200", r.status_code == 200, f"got {r.status_code}: {r.text}")
if r.status_code == 200:
    new_tokens = r.json()
    test("Nouveau access_token", bool(new_tokens.get("access_token")))
    test("Nouveau refresh_token", bool(new_tokens.get("refresh_token")))
    test("Tokens différents", new_tokens.get("access_token") != tokens.get("access_token"))
    # Mettre à jour les tokens
    tokens = new_tokens
    ACCESS = tokens["access_token"]
    HEADERS = {"Authorization": f"Bearer {ACCESS}"}

# ── Test négatif : refresh_token invalide
r_bad_ref = requests.post(f"{BASE}/refresh", json={"refresh_token": "invalid.token.value"})
test("Refresh invalide → 401", r_bad_ref.status_code == 401, f"got {r_bad_ref.status_code}")


# ═══════════════════════════════════════════════════════════════════════════════
#  8. MOT DE PASSE OUBLIÉ
# ═══════════════════════════════════════════════════════════════════════════════
section("8. POST /forgot-password — Mot de passe oublié")

r = requests.post(f"{BASE}/forgot-password", json={"email": DOCTEUR_EMAIL})
test("Status 200", r.status_code == 200, f"got {r.status_code}: {r.text}")
if r.status_code == 200:
    fp = r.json()
    test("message présent", bool(fp.get("message")))
    RESET_TOKEN = fp.get("reset_token")  # Disponible en mode DEBUG
    test("reset_token (mode DEBUG)", bool(RESET_TOKEN), "Pas en mode DEBUG ?")

# ── Test : email inexistant (réponse identique, pas de fuite)
r_fake = requests.post(f"{BASE}/forgot-password", json={"email": "nobody@nowhere.com"})
test("Email inexistant → 200 (pas de fuite)", r_fake.status_code == 200, f"got {r_fake.status_code}")


# ═══════════════════════════════════════════════════════════════════════════════
#  9. RÉINITIALISER MOT DE PASSE
# ═══════════════════════════════════════════════════════════════════════════════
section("9. POST /reset-password — Réinitialiser mot de passe")

RESET_PASSWORD = "ResetSecure789!"

if RESET_TOKEN:
    r = requests.post(f"{BASE}/reset-password", json={
        "token": RESET_TOKEN,
        "nouveau_mot_de_passe": RESET_PASSWORD,
        "confirmation": RESET_PASSWORD,
    })
    test("Status 200", r.status_code == 200, f"got {r.status_code}: {r.text}")
    if r.status_code == 200:
        test("message succès", "succès" in r.json().get("message", "").lower())

    # Vérifier le login avec le nouveau mdp
    r_login = requests.post(f"{BASE}/login", json={
        "username": DOCTEUR_EMAIL,
        "password": RESET_PASSWORD,
    })
    test("Login après reset → 200", r_login.status_code == 200, f"got {r_login.status_code}")
    if r_login.status_code == 200:
        tokens = r_login.json()
        ACCESS = tokens["access_token"]
        HEADERS = {"Authorization": f"Bearer {ACCESS}"}

    # ── Test négatif : token invalide
    r_bad_reset = requests.post(f"{BASE}/reset-password", json={
        "token": "invalid.reset.token",
        "nouveau_mot_de_passe": "SomePass123!",
        "confirmation": "SomePass123!",
    })
    test("Token reset invalide → 400", r_bad_reset.status_code == 400, f"got {r_bad_reset.status_code}")
else:
    print("  [SKIP] Pas de reset_token — activer DEBUG=True dans .env")


# ═══════════════════════════════════════════════════════════════════════════════
#  10. SUPPRIMER COMPTE
# ═══════════════════════════════════════════════════════════════════════════════
section("10. DELETE /me — Supprimer compte")

# Déterminer le mot de passe actuel (selon si reset a été fait ou non)
CURRENT_PWD = RESET_PASSWORD if RESET_TOKEN else NEW_PASSWORD

# ── Supprimer le docteur
r = requests.delete(f"{BASE}/me", headers=HEADERS, json={
    "mot_de_passe": CURRENT_PWD,
})
test("Status 200", r.status_code == 200, f"got {r.status_code}: {r.text}")
if r.status_code == 200:
    test("message succès", "succès" in r.json().get("message", "").lower())

# Vérifier que le login ne fonctionne plus
r_gone = requests.post(f"{BASE}/login", json={
    "username": DOCTEUR_EMAIL,
    "password": CURRENT_PWD,
})
test("Login après suppression → 401", r_gone.status_code == 401, f"got {r_gone.status_code}")

# ── Supprimer l'assistant aussi (nettoyage)
if asst_tokens.get("access_token"):
    ASST_HEADERS = {"Authorization": f"Bearer {asst_tokens['access_token']}"}
    r_del_asst = requests.delete(f"{BASE}/me", headers=ASST_HEADERS, json={
        "mot_de_passe": PASSWORD,
    })
    test("Suppression assistant → 200", r_del_asst.status_code == 200, f"got {r_del_asst.status_code}")

# ── Test négatif : mauvais mdp pour suppression
r_tmp = requests.post(f"{BASE}/register", json={
    "nom": "Temp", "prenom": "User", "email": f"temp.{UNIQUE}@test.com",
    "mot_de_passe": PASSWORD, "role": "ASSISTANT",
})
if r_tmp.status_code == 201:
    r_tmp_login = requests.post(f"{BASE}/login", json={
        "username": f"temp.{UNIQUE}@test.com", "password": PASSWORD,
    })
    if r_tmp_login.status_code == 200:
        tmp_headers = {"Authorization": f"Bearer {r_tmp_login.json()['access_token']}"}
        r_bad_del = requests.delete(f"{BASE}/me", headers=tmp_headers, json={
            "mot_de_passe": "WrongPassword!",
        })
        test("Suppression mdp faux → 401", r_bad_del.status_code == 401, f"got {r_bad_del.status_code}")
        # Nettoyer : supprimer le compte temp
        requests.delete(f"{BASE}/me", headers=tmp_headers, json={"mot_de_passe": PASSWORD})


# ═══════════════════════════════════════════════════════════════════════════════
#  RÉSUMÉ
# ═══════════════════════════════════════════════════════════════════════════════
print(f"\n{'='*60}")
print(f"  RÉSULTAT FINAL")
print(f"{'='*60}")
print(f"  Total  : {passed + failed}")
print(f"  Passés : {passed}")
print(f"  Échoués: {failed}")
print(f"{'='*60}")

if failed > 0:
    print("\n  Des tests ont échoué !")
    sys.exit(1)
else:
    print("\n  Tous les tests sont passés !")
    sys.exit(0)
