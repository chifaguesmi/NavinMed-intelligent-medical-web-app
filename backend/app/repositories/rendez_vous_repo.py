from datetime import date, datetime
from sqlalchemy.orm import Session
from uuid import UUID
from app.models.rendez_vous import RendezVous
from app.schemas.rendez_vous import RendezVousCreate, RendezVousUpdate


class RdvRepo:

    def get_by_id(self, db: Session, id: str):
        return db.query(RendezVous).filter(RendezVous.id == id).first()

    def get_all(self, db: Session):
        return db.query(RendezVous).all()

    def create(self, db: Session, data: RendezVousCreate):
        rdv = RendezVous(**data.dict())
        db.add(rdv)
        db.commit()
        db.refresh(rdv)
        return rdv

    def update(self, db: Session, id: str, data: RendezVousUpdate):
        rdv = self.get_by_id(db, id)
        if not rdv:
            return None
        for key, value in data.dict(exclude_unset=True).items():
            setattr(rdv, key, value)
        db.commit()
        db.refresh(rdv)
        return rdv

    def update_statut(self, db: Session, id: str, statut: str):
        rdv = self.get_by_id(db, id)
        if not rdv:
            return None
        rdv.statut = statut
        db.commit()
        db.refresh(rdv)
        return rdv

    def delete(self, db: Session, id: str):
        rdv = self.get_by_id(db, id)
        if not rdv:
            return None
        db.delete(rdv)
        db.commit()
        return rdv

    def get_by_patient(self, db: Session, patient_id: str):
        return db.query(RendezVous).filter(
            RendezVous.patient_id == patient_id
        ).all()

    def get_by_docteur(self, db: Session, docteur_id: str):
        return db.query(RendezVous).filter(
            RendezVous.docteur_id == docteur_id
        ).all()

    def get_by_statut(self, db: Session, statut: str):
        return db.query(RendezVous).filter(
            RendezVous.statut == statut
        ).all()

    def get_by_docteur_and_date(self, db: Session, docteur_id: str, date_cible: date):
        return db.query(RendezVous).filter(
            RendezVous.docteur_id == docteur_id,
            RendezVous.date_heure >= datetime.combine(date_cible, datetime.min.time()),
            RendezVous.date_heure < datetime.combine(date_cible, datetime.max.time()),
        ).all()