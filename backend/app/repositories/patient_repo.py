from sqlalchemy.orm import Session
from uuid import UUID
from typing import Optional, List
from app.models.patient import Patient
from app.schemas.patient import PatientCreate, PatientUpdate


class PatientRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, patient_id: UUID) -> Optional[Patient]:
        return self.db.query(Patient).filter(Patient.id == patient_id).first()

    def get_all(self) -> List[Patient]:
        return self.db.query(Patient).all()

    def get_by_docteur(self, docteur_id: UUID) -> List[Patient]:
        return self.db.query(Patient).filter(Patient.docteur_id == docteur_id).all()

    def get_by_email(self, email: str, docteur_id: UUID | None = None) -> Optional[Patient]:
        query = self.db.query(Patient).filter(Patient.email == email)
        if docteur_id is not None:
            query = query.filter(Patient.docteur_id == docteur_id)
        return query.first()

    def create(self, patient_data: PatientCreate) -> Patient:
        patient = Patient(**patient_data.model_dump())
        self.db.add(patient)
        self.db.commit()
        self.db.refresh(patient)
        return patient

    def update(self, patient_id: UUID, data: PatientUpdate) -> Optional[Patient]:
        patient = self.get_by_id(patient_id)
        if not patient:
            return None
        for key, value in data.model_dump(exclude_unset=True).items():
            setattr(patient, key, value)
        self.db.commit()
        self.db.refresh(patient)
        return patient

    def delete(self, patient_id: UUID) -> Optional[Patient]:
        patient = self.get_by_id(patient_id)
        if not patient:
            return None
        self.db.delete(patient)
        self.db.commit()
        return patient