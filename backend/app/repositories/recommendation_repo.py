from sqlalchemy.orm import Session
from app.models.recommendation import Recommendation
from app.repositories.base_repo import BaseRepository
import uuid

class RecommendationRepository(BaseRepository[Recommendation]):
    def __init__(self, db: Session):
        super().__init__(db, Recommendation)

    def get_by_patient(self, patient_id: uuid.UUID):
        return self.db.query(Recommendation)\
            .filter(Recommendation.patient_id == patient_id)\
            .all()

    def get_by_consultation(self, consultation_id: uuid.UUID):
        return self.db.query(Recommendation)\
            .filter(Recommendation.consultation_id == consultation_id)\
            .all()

    def get_by_type(self, type: str):
        return self.db.query(Recommendation)\
            .filter(Recommendation.type == type)\
            .all()