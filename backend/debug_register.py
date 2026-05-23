"""Debug script — test le register et diagnostique les erreurs."""
from app.core.database import SessionLocal
from sqlalchemy import text

db = SessionLocal()

# 1. Vérifier si l'utilisateur existe déjà
row = db.execute(text("SELECT id, email, role FROM utilisateurs WHERE email = :e"), {"e": "chifaguesmi9@gmail.com"}).fetchone()
print("User existant:", row)

# 2. Lister les RPPS dans docteurs
rpps_rows = db.execute(text("SELECT rpps FROM docteurs")).fetchall()
print("RPPS existants:", [r[0] for r in rpps_rows])

# 3. Vérifier la structure des tables
cols_u = db.execute(text("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'utilisateurs' ORDER BY ordinal_position")).fetchall()
print("\n=== Table utilisateurs ===")
for c in cols_u:
    print(f"  {c[0]:30s} {c[1]}")

cols_d = db.execute(text("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'docteurs' ORDER BY ordinal_position")).fetchall()
print("\n=== Table docteurs ===")
for c in cols_d:
    print(f"  {c[0]:30s} {c[1]}")

# 4. Tester un register en direct
print("\n=== Test register ===")
try:
    from app.schemas.auth import RegisterRequest
    from app.services.auth_service import AuthService

    data = RegisterRequest(
        nom="Test",
        prenom="Chifa",
        email="chifaguesmi9@gmail.com",
        mot_de_passe="TestPass123!",
        role="DOCTEUR",
        specialite="Cardiologie",
        rpps="TESTCHIFA001",
        hopital="CHU Test",
        addresse="123 Rue Test",
        telephone="+33600000000",
        ordre="Ordre Test",
        experience=5,
    )
    result = AuthService(db).register(data)
    print("SUCCESS:", result)
except Exception as e:
    print(f"ERROR: {type(e).__name__}: {e}")
    db.rollback()

# 5. Vérifier après le register
row2 = db.execute(text("SELECT id, email, role FROM utilisateurs WHERE email = :e"), {"e": "chifaguesmi9@gmail.com"}).fetchone()
print("\nUser après register:", row2)

db.close()
