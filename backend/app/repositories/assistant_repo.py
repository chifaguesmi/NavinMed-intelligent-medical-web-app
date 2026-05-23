from sqlalchemy.orm import Session
from uuid import UUID
from app.models.assistant import  Assistant
from app.schemas.assistant import AssistantCreate

class AssistantRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, id:UUID):
        return self.db.query(Assistant).filter(Assistant.id == id).first()
    
    def get_all(self):
        return self.db.query(Assistant).all()

    def create(self, assistant: AssistantCreate):
        assistant = Assistant(**assistant.dict())
        self.db.add(assistant)
        self.db.commit()
        self.db.refresh(assistant)
        return assistant
    
    def update(self, id: UUID, data):
        assistant = self.get_by_id(id)
        if not assistant:
            return None
        for key, value in data.dict(exclude_unset=True).items():
            setattr(assistant, key, value)
        self.db.commit()
        self.db.refresh(assistant)
        return assistant

    def delete(self, id: UUID):
        assistant = self.get_by_id(id)
        if not assistant:
            return None
        self.db.delete(assistant)
        self.db.commit()
        return assistant
    
    def get_by_email(self, email: str):
        return self.db.query(Assistant).filter(Assistant.email == email).first()

    def get_by_docteur(self, docteur_id: UUID):
        return self.db.query(Assistant).filter(Assistant.docteur_id == docteur_id).all()

    

