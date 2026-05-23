import uuid
from datetime import datetime, date
from typing import List
from sqlalchemy.orm import Session
from app.models.rendez_vous import RendezVous


class RdvRepo:

    def create(self, db: Session, payload) -> RendezVous:
        rdv = RendezVous(
            id=uuid.uuid4(),
            patient_id=payload.patient_id,
            docteur_id=payload.docteur_id,
            assistant_id=payload.assistant_id,
            patient_nom=payload.patient_nom,
            patient_telephone=payload.patient_telephone,
            patient_email=payload.patient_email or None,
            date_heure=payload.date_heure,
            motif=payload.motif,
            statut=payload.statut or "EN_ATTENTE",
            patient_date_naissance=getattr(payload, "patient_date_naissance", None),
        )
        db.add(rdv)
        db.commit()
        db.refresh(rdv)
        return rdv

    def get_all(self, db: Session) -> List[RendezVous]:
        return db.query(RendezVous).all()

    def get_by_id(self, db: Session, rdv_id: str) -> RendezVous:
        return db.query(RendezVous).filter(RendezVous.id == rdv_id).first()

    def get_by_docteur(self, db: Session, docteur_id: str) -> List[RendezVous]:
        return db.query(RendezVous).filter(
            RendezVous.docteur_id == docteur_id
        ).order_by(RendezVous.date_heure).all()

    def get_by_assistant(self, db: Session, assistant_id: str) -> List[RendezVous]:
        return db.query(RendezVous).filter(
            RendezVous.assistant_id == assistant_id
        ).order_by(RendezVous.date_heure).all()

    def get_by_docteur_and_date(self, db: Session, docteur_id: str, date_cible: date) -> List[RendezVous]:
        return db.query(RendezVous).filter(
            RendezVous.docteur_id == docteur_id,
            RendezVous.date_heure >= datetime.combine(date_cible, datetime.min.time()),
            RendezVous.date_heure < datetime.combine(date_cible, datetime.max.time()),
            RendezVous.statut != "ANNULE",
        ).order_by(RendezVous.date_heure).all()

    def get_by_patient(self, db: Session, patient_id: str) -> List[RendezVous]:
        return db.query(RendezVous).filter(
            RendezVous.patient_id == patient_id
        ).order_by(RendezVous.date_heure).all()

    def update(self, db: Session, rdv_id: str, payload) -> RendezVous:
        rdv = db.query(RendezVous).filter(RendezVous.id == rdv_id).first()
        if not rdv:
            return None
        for key, value in payload.model_dump(exclude_unset=True).items():
            setattr(rdv, key, value)
        db.commit()
        db.refresh(rdv)
        return rdv

    def update_statut(self, db: Session, rdv_id: str, statut: str) -> RendezVous:
        rdv = db.query(RendezVous).filter(RendezVous.id == rdv_id).first()
        if not rdv:
            return None
        rdv.statut = statut
        db.commit()
        db.refresh(rdv)
        return rdv

    def delete(self, db: Session, rdv_id: str) -> RendezVous:
        rdv = db.query(RendezVous).filter(RendezVous.id == rdv_id).first()
        if not rdv:
            return None
        db.delete(rdv)
        db.commit()
        return rdv