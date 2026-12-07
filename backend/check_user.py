"""Dev helper: show a user and their docteur row.  Usage: python check_user.py <email>"""
import sys

from sqlalchemy import text

from app.core.database import SessionLocal

email = sys.argv[1] if len(sys.argv) > 1 else None
if not email:
    sys.exit("Usage: python check_user.py <email>")

db = SessionLocal()
try:
    r = db.execute(
        text("SELECT id, email, role FROM utilisateurs WHERE email = :e"), {"e": email}
    ).fetchone()
    print("User:", r)
    if r:
        d = db.execute(text("SELECT id FROM docteurs WHERE id = :i"), {"i": r[0]}).fetchone()
        print("Docteur row:", d)
finally:
    db.close()
