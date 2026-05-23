"""
Run once to create the admin user in the database.
Usage: python seed_admin.py
Uses raw SQL to bypass SQLAlchemy polymorphic inheritance issues.
"""
import os
import sys
import uuid

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from dotenv import load_dotenv
dotenv_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
load_dotenv(dotenv_path=dotenv_path, override=True)

from app.core.database import SessionLocal
from passlib.context import CryptContext
from sqlalchemy import text

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def seed_admin():
    db = SessionLocal()
    try:
        email    = os.getenv("ADMIN_EMAIL")
        password = os.getenv("ADMIN_PASSWORD")
        nom      = os.getenv("ADMIN_NOM", "Admin")
        prenom   = os.getenv("ADMIN_PRENOM", "NavinMed")

        if not email or not password:
            print("❌ ADMIN_EMAIL or ADMIN_PASSWORD not set in .env")
            return

        # Check if admin already exists
        existing = db.execute(
            text("SELECT id FROM utilisateurs WHERE email = :email"),
            {"email": email}
        ).fetchone()

        if existing:
            print(f"⚠️  Admin already exists: {email}")
            return

        admin_id = str(uuid.uuid4())
        hashed   = pwd_context.hash(password)

        # 1 — Insert into utilisateurs directly (bypasses polymorphic ORM)
        db.execute(text("""
            INSERT INTO utilisateurs (id, nom, prenom, email, mot_de_passe, role, email_verified)
            VALUES (:id, :nom, :prenom, :email, :mot_de_passe, 'ADMIN', true)
        """), {
            "id":           admin_id,
            "nom":          nom,
            "prenom":       prenom,
            "email":        email,
            "mot_de_passe": hashed,
        })

        # 2 — Insert into admins
        db.execute(text("""
            INSERT INTO admins (id, permissions)
            VALUES (:id, 'all')
        """), {"id": admin_id})

        db.commit()
        print(f"✅ Admin created successfully: {email}")

    except Exception as e:
        db.rollback()
        print(f"❌ Error: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed_admin()