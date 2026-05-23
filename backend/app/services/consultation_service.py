from sqlalchemy.orm import Session
from uuid import UUID, uuid4
from datetime import datetime, timezone
from typing import List, Optional
from app.models.document import Document
from app.models.consultation import Consultation
from app.models.dossier_medical import DossierMedical
from app.schemas.consultation import ConsultationCreate, ConsultationUpdate
from app.services.pdf_service import generate_and_upload_pdf


class ConsultationService:
    def __init__(self, db: Session):
        self.db = db

    def create_consultation(self, docteur_id: UUID, data: ConsultationCreate) -> Consultation:
        consultation = Consultation(
            patient_id=data.patient_id,
            docteur_id=docteur_id,
            patient_nom=data.patient_nom,
            patient_age=data.patient_age,
            date_consultation=data.date_consultation,
            motif=data.motif,
            note=data.note,
        )
        self.db.add(consultation)
        self.db.flush()

        try:
            pdf_url = generate_and_upload_pdf(consultation)
            consultation.note_pdf_url = pdf_url

            doc = Document(
                id=uuid4(),
                patient_id=data.patient_id,
                consultation_id=consultation.id,
                nom=f"Consultation_{consultation.patient_nom}_{consultation.date_consultation.strftime('%d-%m-%Y')}.pdf",
                type="Rapport médical",
                contenu=pdf_url,
                date_ajout=datetime.now(timezone.utc),
            )
            self.db.add(doc)
        except Exception as e:
            print(f"[PDF] Erreur génération PDF: {e}")

        existing_dossier = self.db.query(DossierMedical).filter(
            DossierMedical.patient_id == data.patient_id,
            DossierMedical.docteur_id == docteur_id,
        ).first()

        if not existing_dossier:
            dossier = DossierMedical(
                id=uuid4(),
                docteur_id=docteur_id,
                patient_id=data.patient_id,
                consultation_id=consultation.id,
                titre=f"Dossier médical — {data.patient_nom}",
                description=f"Dossier créé automatiquement.\nMotif : {data.motif}",
                traitement=None,
                date_creation=datetime.now(timezone.utc),
            )
            self.db.add(dossier)

        self.db.commit()
        self.db.refresh(consultation)
        return consultation

    def get_consultations(self, docteur_id: UUID) -> List[Consultation]:
        return self.db.query(Consultation).filter(
            Consultation.docteur_id == docteur_id
        ).all()

    def get_consultation(self, docteur_id: UUID, consultation_id: UUID) -> Optional[Consultation]:
        return self.db.query(Consultation).filter(
            Consultation.id == consultation_id,
            Consultation.docteur_id == docteur_id
        ).first()

    def update_consultation(self, docteur_id: UUID, consultation_id: UUID, data) -> Optional[Consultation]:
        consultation = self.get_consultation(docteur_id, consultation_id)
        if not consultation:
            return None
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(consultation, field, value)

        try:
            pdf_url = generate_and_upload_pdf(consultation)
            consultation.note_pdf_url = pdf_url

            existing_doc = self.db.query(Document).filter(
                Document.consultation_id == consultation.id
            ).first()

            if existing_doc:
                existing_doc.contenu = pdf_url
                existing_doc.date_ajout = datetime.now(timezone.utc)
            else:
                doc = Document(
                    id=uuid4(),
                    patient_id=consultation.patient_id,
                    consultation_id=consultation.id,
                    nom=f"Consultation_{consultation.patient_nom}_{consultation.date_consultation.strftime('%d-%m-%Y')}.pdf",
                    type="Rapport médical",
                    contenu=pdf_url,
                    date_ajout=datetime.now(timezone.utc),
                )
                self.db.add(doc)
        except Exception as e:
            print(f"[PDF] Erreur re-génération PDF: {e}")

        self.db.commit()
        self.db.refresh(consultation)
        return consultation

    def delete_consultation(self, docteur_id: UUID, consultation_id: UUID) -> bool:
        consultation = self.get_consultation(docteur_id, consultation_id)
        if not consultation:
            return False
        self.db.delete(consultation)
        self.db.commit()
        return True

    def update_statut(self, docteur_id: UUID, consultation_id: UUID, statut: str) -> Optional[Consultation]:
        consultation = self.get_consultation(docteur_id, consultation_id)
        if not consultation:
            return None
        consultation.statut = statut
        self.db.commit()
        self.db.refresh(consultation)
        return consultation

    def get_historique_patient(self, docteur_id: UUID, patient_id: UUID) -> List[Consultation]:
        return self.db.query(Consultation).filter(
            Consultation.docteur_id == docteur_id,
            Consultation.patient_id == patient_id
        ).all()