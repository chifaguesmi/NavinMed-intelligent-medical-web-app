from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.models.utilisateur import Utilisateur

router = APIRouter(prefix="/utilisateurs", tags=["Utilisateurs"])


@router.get("/{user_id}")
def get_utilisateur(user_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("ADMIN"))):
    user = db.query(Utilisateur).filter(Utilisateur.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    return {"id": user.id, "nom": user.nom, "prenom": user.prenom, "email": user.email, "role": user.role}


@router.get("")
def get_all_utilisateurs(db: Session = Depends(get_db), current_user: dict = Depends(require_role("ADMIN"))):
    users = db.query(Utilisateur).filter(Utilisateur.role != "admin").all()
    return [{"id": str(u.id), "nom": u.nom, "prenom": u.prenom, "role": u.role} for u in users]
