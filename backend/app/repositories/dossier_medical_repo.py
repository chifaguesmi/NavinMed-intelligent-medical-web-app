from sqlalchemy.orm import Session
from app.models.dossier_medical import DossierMedical
from app.repositories.base_repo import BaseRepository
import uuid

class DossierMedicalRepository(BaseRepository[DossierMedical]):
    def __init__(self, db: Session):
        super().__init__(db, DossierMedical)

    def get_by_patient(self, patient_id: uuid.UUID):
        return self.db.query(DossierMedical)\
            .filter(DossierMedical.patient_id == patient_id)\
            .all()

    def get_by_docteur(self, docteur_id: uuid.UUID):
        return self.db.query(DossierMedical)\
            .filter(DossierMedical.docteur_id == docteur_id)\
            .all()

    def get_by_consultation(self, consultation_id: uuid.UUID):
        return self.db.query(DossierMedical)\
            .filter(DossierMedical.consultation_id == consultation_id)\
            .first()