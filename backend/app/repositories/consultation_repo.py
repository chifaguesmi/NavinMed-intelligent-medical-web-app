from sqlalchemy.orm import Session
from uuid import UUID
from app.models.consultation import  Consultation
from app.schemas.consultation import ConsultationCreate

class ConsultationRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, id:UUID):
        return self.db.query(Consultation).filter(Consultation.id == id).first()
    
    def get_all(self):
        return self.db.query(Consultation).all()

    def create(self, consultation: ConsultationCreate):
        consultation = Consultation(**consultation.dict())
        self.db.add(consultation)
        self.db.commit()
        self.db.refresh(consultation)
        return consultation
    
    def update(self, id: UUID, data):
        consultation = self.get_by_id(id)
        if not consultation:
            return None
        for key, value in data.dict(exclude_unset=True).items():
            setattr(consultation, key, value)
        self.db.commit()
        self.db.refresh(consultation)
        return consultation

    def delete(self, id: UUID):
        consultation = self.get_by_id(id)
        if not consultation:
            return None
        self.db.delete(consultation)
        self.db.commit()
        return consultation

    def get_by_patient(self, patient_id: UUID):
        return self.db.query(Consultation).filter(Consultation.patient_id == patient_id).all()

    def get_by_docteur(self, docteur_id: UUID):
        return self.db.query(Consultation).filter(Consultation.docteur_id == docteur_id).all()
