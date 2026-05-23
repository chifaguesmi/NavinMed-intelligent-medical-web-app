from sqlalchemy.orm import Session
from app.models.notification_sms import NotificationSMS
from app.repositories.base_repo import BaseRepository
import uuid

class NotificationSMSRepository(BaseRepository[NotificationSMS]):
    def __init__(self, db: Session):
        super().__init__(db, NotificationSMS)

    def get_by_patient(self, patient_id: uuid.UUID):
        return self.db.query(NotificationSMS)\
            .filter(NotificationSMS.patient_id == patient_id)\
            .all()

    def get_by_docteur(self, docteur_id: uuid.UUID):
        return self.db.query(NotificationSMS)\
            .filter(NotificationSMS.docteur_id == docteur_id)\
            .all()

    def get_by_statut(self, statut: str):
        return self.db.query(NotificationSMS)\
            .filter(NotificationSMS.statut == statut)\
            .all()