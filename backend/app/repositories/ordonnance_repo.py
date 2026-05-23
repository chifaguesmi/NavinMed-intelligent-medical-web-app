from sqlalchemy.orm import Session
from app.models.ordonnance import Ordonnance
from app.repositories.base_repo import BaseRepository
import uuid

class OrdonnanceRepository(BaseRepository[Ordonnance]):
    def __init__(self, db: Session):
        super().__init__(db, Ordonnance)

    def get_by_patient(self, patient_id: uuid.UUID):
        return self.db.query(Ordonnance)\
            .filter(Ordonnance.patient_id == patient_id)\
            .all()

    def get_by_docteur(self, docteur_id: uuid.UUID):
        return self.db.query(Ordonnance)\
            .filter(Ordonnance.docteur_id == docteur_id)\
            .all()

    def get_by_consultation(self, consultation_id: uuid.UUID):
        return self.db.query(Ordonnance)\
            .filter(Ordonnance.consultation_id == consultation_id)\
            .all()