from typing import Optional, List
from uuid import UUID
from sqlalchemy.orm import Session

from app.models.patient import Patient
from app.models.dossier_medical import DossierMedical
from app.repositories.patient_repo import PatientRepository
from app.schemas.patient import PatientCreate, PatientUpdate


class PatientService:
    def __init__(self, db: Session):
        self.db = db  # ✅ ajouté
        self.repo = PatientRepository(db)

    def create_patient(self, payload: PatientCreate) -> Patient:  # ✅ indenté dans la classe
        if payload.email:
            existing = self.repo.get_by_email(payload.email, payload.docteur_id)
            if existing:
                raise ValueError("Email déjà existant")

        patient = self.repo.create(payload)

        # ✅ Créer automatiquement un dossier médical
        dossier = DossierMedical(
            patient_id=patient.id,
            docteur_id=patient.docteur_id,
            titre=f"Dossier - {patient.nom} {patient.prenom}",
            description="Dossier médical créé automatiquement",
        )
        self.db.add(dossier)
        self.db.commit()

        return patient

    def get_patient(self, patient_id: UUID) -> Optional[Patient]:
        return self.repo.get_by_id(patient_id)

    def get_all_patients(self) -> List[Patient]:
        return self.repo.get_all()

    def get_patients_by_docteur(self, docteur_id: UUID) -> List[Patient]:
        return self.repo.get_by_docteur(docteur_id)

    def update_patient(self, patient_id: UUID, payload: PatientUpdate) -> Optional[Patient]:
        patient = self.repo.get_by_id(patient_id)
        if not patient:
            return None

        if payload.email:
            existing = self.repo.get_by_email(payload.email, patient.docteur_id)
            if existing and existing.id != patient_id:
                raise ValueError("Email déjà existant")

        return self.repo.update(patient_id, payload)

    def delete_patient(self, patient_id: UUID) -> bool:
        patient = self.repo.get_by_id(patient_id)
        if not patient:
            return False
        self.repo.delete(patient_id)
        return True