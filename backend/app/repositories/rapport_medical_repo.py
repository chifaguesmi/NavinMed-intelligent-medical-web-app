from sqlalchemy.orm import Session
from app.models.rapport_medical import RapportMedical
from app.repositories.base_repo import BaseRepository
import uuid

class RapportMedicalRepository(BaseRepository[RapportMedical]):
    def __init__(self, db: Session):
        super().__init__(db, RapportMedical)

    def get_by_patient(self, patient_id: uuid.UUID):
        return self.db.query(RapportMedical)\
            .filter(RapportMedical.patient_id == patient_id)\
            .all()

    def get_by_consultation(self, consultation_id: uuid.UUID):
        return self.db.query(RapportMedical)\
            .filter(RapportMedical.consultation_id == consultation_id)\
            .all()

    def get_by_dossier(self, dossier_id: uuid.UUID):
        return self.db.query(RapportMedical)\
            .filter(RapportMedical.dossier_id == dossier_id)\
            .all()