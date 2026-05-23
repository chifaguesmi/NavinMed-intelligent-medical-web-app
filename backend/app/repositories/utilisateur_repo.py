from sqlalchemy.orm import Session
from uuid import UUID
from app.models.utilisateur import Utilisateur


class UtilisateurRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, id: UUID):
        return self.db.query(Utilisateur).filter(Utilisateur.id == id).first()

    def get_by_email(self, email: str):
        return self.db.query(Utilisateur).filter(Utilisateur.email == email).first()

    def email_exists(self, email: str) -> bool:
        return self.db.query(Utilisateur).filter(Utilisateur.email == email).first() is not None

    def create(self, nom: str, prenom: str, email: str, hashed_password: str, role: str) -> Utilisateur:
        utilisateur = Utilisateur(
            nom=nom,
            prenom=prenom,
            email=email,
            mot_de_passe=hashed_password,
            role=role,
        )
        self.db.add(utilisateur)
        self.db.commit()
        self.db.refresh(utilisateur)
        return utilisateur

    def update(self, id: UUID, data):
        utilisateur = self.get_by_id(id)
        if not utilisateur:
            return None
        for key, value in data.dict(exclude_unset=True).items():
            setattr(utilisateur, key, value)
        self.db.commit()
        self.db.refresh(utilisateur)
        return utilisateur

    def delete(self, id: UUID):
        utilisateur = self.get_by_id(id)
        if not utilisateur:
            return None
        self.db.delete(utilisateur)
        self.db.commit()
        return utilisateur