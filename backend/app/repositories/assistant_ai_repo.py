from sqlalchemy.orm import Session
from app.models.assistant_ai import AssistantAI
from app.repositories.base_repo import BaseRepository

class AssistantAIRepository(BaseRepository[AssistantAI]):
    def __init__(self, db: Session):
        super().__init__(db, AssistantAI)

    def get_by_version(self, version: str):
        return self.db.query(AssistantAI)\
            .filter(AssistantAI.version == version)\
            .first()

    def get_by_nom(self, nom: str):
        return self.db.query(AssistantAI)\
            .filter(AssistantAI.nom == nom)\
            .first()