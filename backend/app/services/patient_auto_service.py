from sqlalchemy.orm import Session
from app.models.patient import Patient
from app.models.rendez_vous import RendezVous
import uuid as uuid_lib


def _extraire_nom_prenom(nom_complet: str):
    parties = nom_complet.strip().split(" ", 1)
    prenom = parties[0] if len(parties) > 0 else ""
    nom    = parties[1] if len(parties) > 1 else ""
    return nom, prenom


def _patient_existe(db: Session, rdv: RendezVous):
    """
    Cherche un patient par nom + prénom + date_naissance + docteur_id.
    """
    nom, prenom = _extraire_nom_prenom(rdv.patient_nom)

    return (
        db.query(Patient)
        .filter(
            Patient.nom == nom,
            Patient.prenom == prenom,
            Patient.date_naissance == rdv.patient_date_naissance,
            Patient.docteur_id == rdv.docteur_id,
        )
        .first()
    )


def _compter_rdv_confirmes(db: Session, rdv: RendezVous, rdv_id_exclu: str) -> int:
    """
    Compte les RDV CONFIRMES du même patient (nom + date_naissance)
    chez le même médecin, en excluant le RDV courant.
    """
    return (
        db.query(RendezVous)
        .filter(
            RendezVous.patient_nom == rdv.patient_nom,
            RendezVous.patient_date_naissance == rdv.patient_date_naissance,
            RendezVous.docteur_id == rdv.docteur_id,
            RendezVous.statut == "CONFIRME",
            RendezVous.id != rdv_id_exclu,
        )
        .count()
    )


def creer_fiche_si_nouveau(db: Session, rdv: RendezVous) -> None:
    existe = _patient_existe(db, rdv)
    if existe:
        return  # patient déjà connu → rien à faire

    nom, prenom = _extraire_nom_prenom(rdv.patient_nom)

    nouveau_patient = Patient(
        id=uuid_lib.uuid4(),
        docteur_id=rdv.docteur_id,
        nom=nom,
        prenom=prenom,
        numero_telephone=rdv.patient_telephone,
        email=getattr(rdv, "patient_email", None),
        date_naissance=rdv.patient_date_naissance,
        statut="Nouveau patient",
    )
    db.add(nouveau_patient)


def supprimer_fiche_si_seul_rdv(db: Session, rdv: RendezVous) -> None:
    """
    Supprime la fiche patient SEULEMENT si c'est son dernier RDV confirmé
    chez ce docteur.
    """
    patient = _patient_existe(db, rdv)
    if not patient:
        return  # pas de fiche → rien à faire

    autres = _compter_rdv_confirmes(db, rdv, str(rdv.id))
    if autres > 0:
        return  # a d'autres RDV confirmés → on garde la fiche

    # ✅ CORRECTION : Supprimer la fiche et COMMIT
    db.delete(patient)
    db.commit()  # ← IMPORTANT : Persister la suppression en BD !