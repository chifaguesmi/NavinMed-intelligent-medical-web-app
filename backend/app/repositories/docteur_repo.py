from sqlalchemy.orm import Session
from uuid import UUID
from app.models.docteur import  Docteur
from app.schemas.docteur import DocteurCreate

class DocteurRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, id:UUID):
        return self.db.query(Docteur).filter(Docteur.id == id).first()
    
    def get_all(self):
        return self.db.query(Docteur).all()

    def create(self, docteur: DocteurCreate):
        docteur = Docteur(**docteur.dict())
        self.db.add(docteur)
        self.db.commit()
        self.db.refresh(docteur)
        return docteur
    
    def update(self, id: UUID, data):
        docteur = self.get_by_id(id)
        if not docteur:
            return None
        for key, value in data.dict(exclude_unset=True).items():
            setattr(docteur, key, value)
        self.db.commit()
        self.db.refresh(docteur)
        return docteur

    def delete(self, id: UUID):
        docteur = self.get_by_id(id)
        if not docteur:
            return None
        self.db.delete(docteur)
        self.db.commit()
        return docteur
    
    def get_by_email(self, email: str):
        return self.db.query(Docteur).filter(Docteur.email == email).first()
    
    def get_by_rpps(self, rpps: str):
        return self.db.query(Docteur).filter(Docteur.rpps == rpps).first()
