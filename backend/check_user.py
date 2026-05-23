from app.core.database import SessionLocal
from sqlalchemy import text

db = SessionLocal()
r = db.execute(text("SELECT id, email, role FROM utilisateurs WHERE email='chifaguesmi9@gmail.com'")).fetchone()
print("User:", r)
if r:
    d = db.execute(text(f"SELECT id FROM docteurs WHERE id='{r[0]}'")).fetchone()
    print("Docteur row:", d)
db.close()
