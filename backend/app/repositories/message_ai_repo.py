from sqlalchemy.orm import Session
from app.models.message_ai import MessageAI
from app.repositories.base_repo import BaseRepository
import uuid

class MessageAIRepository(BaseRepository[MessageAI]):
    def __init__(self, db: Session):
        super().__init__(db, MessageAI)

    def get_by_docteur(self, docteur_id: uuid.UUID):
        return self.db.query(MessageAI)\
            .filter(MessageAI.docteur_id == docteur_id)\
            .order_by(MessageAI.date_envoi)\
            .all()

    def get_by_patient(self, patient_id: uuid.UUID):
        return self.db.query(MessageAI)\
            .filter(MessageAI.patient_id == patient_id)\
            .all()

    def get_by_agent(self, agent_ai_id: uuid.UUID):
        return self.db.query(MessageAI)\
            .filter(MessageAI.agent_ai_id == agent_ai_id)\
            .all()