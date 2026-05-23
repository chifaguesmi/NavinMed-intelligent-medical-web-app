from app.core.database import SessionLocal
from sqlalchemy import text

db = SessionLocal()
rows = db.execute(text("SELECT rpps FROM docteurs")).fetchall()
print("RPPS existants:")
for r in rows:
    print(f"  {r[0]}")

# Cleanup: orphan utilisateurs without matching docteur
orphans = db.execute(text("""
    SELECT u.id, u.email FROM utilisateurs u 
    WHERE u.role='docteur' 
    AND u.id NOT IN (SELECT id FROM docteurs)
""")).fetchall()
print(f"\nOrphelins (utilisateur sans docteur): {len(orphans)}")
for o in orphans:
    print(f"  {o[0]} - {o[1]}")
db.close()
