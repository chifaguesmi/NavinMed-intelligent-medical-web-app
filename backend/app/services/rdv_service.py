from datetime import datetime, date, timedelta, timezone
import logging
import secrets

from fastapi import HTTPException, status
from sqlalchemy.orm import Session


logger = logging.getLogger("navinmed")


class RDVService:
    def __init__(self, rdv_repo):
        self.rdv_repo = rdv_repo

    def create_rdv(self, db: Session, payload):
        from app.models.rendez_vous import RendezVous

        date_heure = payload.date_heure

        if date_heure.tzinfo is None:
            date_heure = date_heure.replace(tzinfo=timezone.utc)
        else:
            date_heure = date_heure.astimezone(timezone.utc)

        payload.date_heure = date_heure

        if date_heure < datetime.now(timezone.utc):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La date du rendez-vous ne peut pas être dans le passé",
            )

        existing = (
            db.query(RendezVous)
            .filter(
                RendezVous.docteur_id == payload.docteur_id,
                RendezVous.date_heure == payload.date_heure,
                RendezVous.statut != "ANNULE",
            )
            .first()
        )

        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ce créneau est déjà réservé pour ce médecin",
            )

        return self.rdv_repo.create(db, payload)

    def get_rdv(self, db: Session, rdv_id: str):
        rdv = self.rdv_repo.get_by_id(db, rdv_id)

        if not rdv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Rendez-vous introuvable",
            )

        return rdv

    def get_rdvs_by_docteur(self, db: Session, docteur_id: str):
        return self.rdv_repo.get_by_docteur(db, docteur_id)

    def get_rdvs_by_patient(self, db: Session, patient_id: str):
        return self.rdv_repo.get_by_patient(db, patient_id)

    def update_rdv(self, db: Session, rdv_id: str, payload):
        rdv = self.rdv_repo.update(db, rdv_id, payload)

        if not rdv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Rendez-vous introuvable",
            )

        return rdv

    def update_statut(self, db: Session, rdv_id: str, statut: str):
        import uuid as uuid_lib

        from app.models.rendez_vous import RendezVous
        from app.models.patient import Patient
        from app.models.dossier_medical import DossierMedical

        statuts_valides = ["EN_ATTENTE", "CONFIRME", "ANNULE"]

        if statut not in statuts_valides:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Statut invalide. Valeurs acceptées : EN_ATTENTE, CONFIRME, ANNULE",
            )

        rdv = db.query(RendezVous).filter(RendezVous.id == rdv_id).first()

        if not rdv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Rendez-vous introuvable",
            )

        ancien_statut = rdv.statut
        rdv.statut = statut

        if statut == "ANNULE" and ancien_statut == "CONFIRME":
            self._send_cancellation_notifications(db, rdv)

        if statut == "CONFIRME":
            self._create_patient_if_needed(db, rdv, Patient, DossierMedical, uuid_lib)

            should_send_confirmation = ancien_statut != "CONFIRME" or not rdv.cancel_token

            if should_send_confirmation:
                self._send_confirmation_notifications(db, rdv)

        db.commit()
        db.refresh(rdv)

        return rdv
    


    def _create_patient_if_needed(self, db: Session, rdv, Patient, DossierMedical, uuid_lib):
        if rdv.patient_id is not None or not rdv.patient_nom:
            return

        patient = None

        if rdv.patient_email:
            patient = (
                db.query(Patient)
                .filter(
                    Patient.email == rdv.patient_email,
                    Patient.docteur_id == rdv.docteur_id,
                )
                .first()
            )

        if patient is None and rdv.patient_telephone:
            patient = (
                db.query(Patient)
                .filter(
                    Patient.numero_telephone == rdv.patient_telephone,
                    Patient.docteur_id == rdv.docteur_id,
                )
                .first()
            )

        if patient is None:
            parts = rdv.patient_nom.strip().split(" ", 1)
            prenom = parts[0]
            nom = parts[1] if len(parts) > 1 else "-"

            patient = Patient(
                id=uuid_lib.uuid4(),
                docteur_id=rdv.docteur_id,
                nom=nom,
                prenom=prenom,
                email=rdv.patient_email or None,
                numero_telephone=rdv.patient_telephone or None,
                date_naissance=getattr(rdv, "patient_date_naissance", None),
                statut="Nouveau patient",
            )

            db.add(patient)
            db.flush()

            dossier = DossierMedical(
                patient_id=patient.id,
                docteur_id=rdv.docteur_id,
                titre=f"Dossier - {prenom} {nom}",
                description="Dossier médical créé automatiquement",
            )

            db.add(dossier)

        rdv.patient_id = patient.id

    def _get_telephone_docteur(self, db: Session, docteur_id):
        from app.models.utilisateur import Utilisateur
        utilisateur = db.query(Utilisateur).filter(Utilisateur.id == docteur_id).first()
        return getattr(utilisateur, "telephone", None) if utilisateur else None

    def _send_confirmation_notifications(self, db: Session, rdv):
        from app.core.config import settings
        from app.models.docteur import Docteur
        from app.models.assistant import Assistant, StatutAssistant

        if not rdv.cancel_token:
            rdv.cancel_token = secrets.token_urlsafe(32)

        frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:3000").rstrip("/")
        confirmation_url = f"{frontend_url}/confirmation-rdv/{rdv.cancel_token}"

        date_formatee = rdv.date_heure.strftime("%d/%m/%Y à %Hh%M")

        docteur = db.query(Docteur).filter(Docteur.id == rdv.docteur_id).first()
        nom_docteur = (
            f"Dr. {docteur.prenom} {docteur.nom}"
            if docteur
            else "votre médecin"
        )

        telephone_docteur = self._get_telephone_docteur(db, rdv.docteur_id)

        assistante = (
            db.query(Assistant)
            .filter(
                Assistant.doctor_related_id == rdv.docteur_id,
                Assistant.statut == StatutAssistant.ACTIF,
            )
            .first()
        )

        if assistante:
            telephone_contact = getattr(assistante, "telephone", None) or telephone_docteur or "Non renseigné"
            contact_label = "la secrétaire"
        else:
            telephone_contact = telephone_docteur or "Non renseigné"
            contact_label = "le médecin"

        if rdv.patient_telephone:
            try:
                from app.services.sms import send_sms_confirmation

                sms_result = send_sms_confirmation(
                    telephone=rdv.patient_telephone,
                    nom_patient=rdv.patient_nom,
                    nom_docteur=nom_docteur,
                    date_heure=date_formatee,
                    confirmation_url=confirmation_url,
                    telephone_contact=telephone_contact,
                    contact_label=contact_label,
                )

                logger.info("SMS confirmation result for RDV %s: %s", rdv.id, sms_result)
            except Exception as exc:
                logger.error("SMS confirmation failed for RDV %s: %s", rdv.id, exc)

        if rdv.patient_email:
            try:
                from app.services.email_service import send_rdv_confirmation_email

                send_rdv_confirmation_email(
                    email=rdv.patient_email,
                    nom_patient=rdv.patient_nom,
                    nom_docteur=nom_docteur,
                    date_heure=date_formatee,
                    confirmation_url=confirmation_url,
                    telephone_assistante=telephone_contact,
                )

                logger.info("Email confirmation sent for RDV %s", rdv.id)
            except Exception as exc:
                logger.error("Email confirmation failed for RDV %s: %s", rdv.id, exc)
    def _send_cancellation_notifications(self, db: Session, rdv):
        from app.core.config import settings
        from app.models.docteur import Docteur
        from app.models.assistant import Assistant, StatutAssistant

        date_formatee = rdv.date_heure.strftime("%d/%m/%Y à %Hh%M")

        docteur = db.query(Docteur).filter(Docteur.id == rdv.docteur_id).first()
        nom_docteur = f"Dr. {docteur.prenom} {docteur.nom}" if docteur else "votre médecin"

        telephone_docteur = self._get_telephone_docteur(db, rdv.docteur_id)

        assistante = (
            db.query(Assistant)
            .filter(
                Assistant.doctor_related_id == rdv.docteur_id,
                Assistant.statut == StatutAssistant.ACTIF,
            )
            .first()
        )

        if assistante:
            telephone_contact = getattr(assistante, "telephone", None) or telephone_docteur or "Non renseigné"
            contact_label = "la secrétaire"
        else:
            telephone_contact = telephone_docteur or "Non renseigné"
            contact_label = "le médecin"

        if rdv.patient_telephone:
            try:
                from app.services.sms import send_sms_cancellation
                send_sms_cancellation(
                    telephone=rdv.patient_telephone,
                    nom_patient=rdv.patient_nom,
                    nom_docteur=nom_docteur,
                    date_heure=date_formatee,
                    telephone_contact=telephone_contact,
                    contact_label=contact_label,
                )
                logger.info("SMS annulation sent for RDV %s", rdv.id)
            except Exception as exc:
                logger.error("SMS annulation failed for RDV %s: %s", rdv.id, exc)
    def get_rdv_info_by_token(self, db: Session, cancel_token: str):
        from app.models.rendez_vous import RendezVous
        from app.models.docteur import Docteur
        from app.models.assistant import Assistant, StatutAssistant

        rdv = (
            db.query(RendezVous)
            .filter(RendezVous.cancel_token == cancel_token)
            .first()
        )

        if not rdv:
            raise HTTPException(status_code=404, detail="Lien invalide ou expiré")

        docteur = db.query(Docteur).filter(Docteur.id == rdv.docteur_id).first()
        docteur_nom = (
            f"Dr. {docteur.prenom} {docteur.nom}"
            if docteur
            else "Votre médecin"
        )

        assistante = (
            db.query(Assistant)
            .filter(
                Assistant.doctor_related_id == rdv.docteur_id,
                Assistant.statut == StatutAssistant.ACTIF,
            )
            .first()
        )

        telephone_docteur = self._get_telephone_docteur(db, rdv.docteur_id)

        telephone_assistante = (
            getattr(assistante, "telephone", None)
            or getattr(assistante, "numero_telephone", None)
            or telephone_docteur
            or "Non renseigné"
        )

        adresse = None

        if docteur:
            adresse = (
                getattr(docteur, "addresse", None)
                or getattr(docteur, "adresse", None)
                or getattr(docteur, "cabinet", None)
                or getattr(docteur, "hopital", None)
            )

        return {
            "id": str(rdv.id),
            "patient_nom": rdv.patient_nom,
            "patient_email": rdv.patient_email,
            "patient_telephone": rdv.patient_telephone,
            "docteur_nom": docteur_nom,
            "docteur_id": str(rdv.docteur_id),
            "date_heure": rdv.date_heure.isoformat(),
            "motif": rdv.motif,
            "statut": rdv.statut,
            "telephone_assistante": telephone_assistante,
            "adresse": adresse,
            "message_annulation": "Pour annuler ou modifier ce rendez-vous, veuillez appeler l'assistante.",
        }

    def annuler_par_token(self, db: Session, cancel_token: str, motif_annulation: str = ""):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="L'annulation en ligne n'est pas autorisée. Veuillez appeler l'assistante.",
        )

    def delete_rdv(self, db: Session, rdv_id: str):
        rdv = self.rdv_repo.delete(db, rdv_id)

        if not rdv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Rendez-vous introuvable",
            )

        return {"message": "Rendez-vous supprimé avec succès"}

    def get_creneaux_libres(self, db: Session, docteur_id: str, date_cible: date):
        creneaux_possibles = []
        heure_debut = datetime.combine(date_cible, datetime.min.time()).replace(hour=8)
        heure_fin = datetime.combine(date_cible, datetime.min.time()).replace(hour=18)

        current = heure_debut

        while current < heure_fin:
            creneaux_possibles.append(current)
            current += timedelta(minutes=30)

        rdvs_existants = self.rdv_repo.get_by_docteur_and_date(
            db,
            docteur_id,
            date_cible,
        )

        heures_occupees = {
            rdv.date_heure.replace(second=0, microsecond=0)
            for rdv in rdvs_existants
        }

        return [
            {"date_heure": c}
            for c in creneaux_possibles
            if c not in heures_occupees
            and c.replace(tzinfo=timezone.utc) > datetime.now(timezone.utc)
        ]