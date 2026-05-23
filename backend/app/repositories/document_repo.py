from sqlalchemy.orm import Session
from uuid import UUID
from app.models.document import  Document
from app.schemas.document import DocumentCreate

class DocumentRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, id:UUID):
        return self.db.query(Document).filter(Document.id == id).first()
    
    def get_all(self):
        return self.db.query(Document).all()

    def create(self, document: DocumentCreate):
        document = Document(**document.dict())
        self.db.add(document)
        self.db.commit()
        self.db.refresh(document)
        return document
    
    def update(self, id: UUID, data):
        document = self.get_by_id(id)
        if not document:
            return None
        for key, value in data.dict(exclude_unset=True).items():
            setattr(document, key, value)
        self.db.commit()
        self.db.refresh(document)
        return document

    def delete(self, id: UUID):
        document = self.get_by_id(id)
        if not document:
            return None
        self.db.delete(document)
        self.db.commit()
        return document

    def get_by_consultation(self, consultation_id: UUID):
        return self.db.query(Document).filter(Document.consultation_id == consultation_id).all()
    
    def get_by_patient(self, patient_id: UUID):
        return self.db.query(Document).filter(Document.patient_id == patient_id).all()
