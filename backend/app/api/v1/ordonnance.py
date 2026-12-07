from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.core.permissions import ensure_docteur_access, ensure_patient_access
from app.models.document import Document
from app.models.dossier_medical import DossierMedical
from app.models.ordonnance import Ordonnance, OrdonnanceLigne
from app.schemas.ordonnance import (
    OrdonnanceCreate,
    OrdonnanceUpdate,
    OrdonnanceResponse,
)

router = APIRouter(prefix="/medecins", tags=["Ordonnances"])


def normalize_ordonnance_lignes(data: OrdonnanceCreate):
    """
    New frontend sends:
    {
      "patient_id": "...",
      "lignes": [
        {"medicament": "...", "dosage": "...", "duree": 7}
      ]
    }

    Old frontend may still send:
    {
      "patient_id": "...",
      "medicament": "...",
      "dosage": "...",
      "duree": 7
    }
    """

    lignes = list(data.lignes or [])

    if not lignes and data.medicament:
        lignes.append(
            {
                "medicament": data.medicament,
                "dosage": data.dosage,
                "duree": data.duree,
            }
        )

    return lignes


def get_ligne_value(ligne, field_name: str):
    if isinstance(ligne, dict):
        return ligne.get(field_name)

    return getattr(ligne, field_name, None)


@router.get(
    "/patients/{patient_id}/ordonnances",
    response_model=List[OrdonnanceResponse],
)
def get_ordonnances_by_patient(
    patient_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_patient_access(current_user, patient_id, db)

    ordonnances = (
        db.query(Ordonnance)
        .options(selectinload(Ordonnance.lignes))
        .filter(Ordonnance.patient_id == patient_id)
        .order_by(Ordonnance.date_creation.desc())
        .all()
    )

    return ordonnances


@router.post(
    "/{docteur_id}/ordonnances",
    response_model=OrdonnanceResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_ordonnance(
    docteur_id: UUID,
    data: OrdonnanceCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_docteur_access(current_user, docteur_id, db)
    ensure_patient_access(current_user, data.patient_id, db)

    lignes = normalize_ordonnance_lignes(data)

    if not lignes:
        raise HTTPException(
            status_code=400,
            detail="Ajoutez au moins un médicament à l'ordonnance",
        )

    ordonnance = Ordonnance(
        consultation_id=data.consultation_id,
        patient_id=data.patient_id,
        docteur_id=docteur_id,
        notes=data.notes,
    )

    db.add(ordonnance)
    db.flush()

    contenu_lignes = []

    for ligne in lignes:
        medicament = get_ligne_value(ligne, "medicament")
        dosage = get_ligne_value(ligne, "dosage")
        frequence = get_ligne_value(ligne, "frequence")
        duree = get_ligne_value(ligne, "duree")

        if not medicament or not str(medicament).strip():
            continue

        db.add(
            OrdonnanceLigne(
                ordonnance_id=ordonnance.id,
                medicament=str(medicament).strip(),
                dosage=str(dosage).strip() if dosage else None,
                frequence=str(frequence).strip() if frequence else None,
                duree=duree,
            )
        )

        contenu_lignes.append(
            f"- {medicament}"
            f"{f' | Dosage: {dosage}' if dosage else ''}"
            f"{f' | Durée: {duree} jours' if duree else ''}"
        )

    if not contenu_lignes:
        raise HTTPException(
            status_code=400,
            detail="Aucun médicament valide dans l'ordonnance",
        )

    dossier = (
        db.query(DossierMedical)
        .filter(
            DossierMedical.patient_id == data.patient_id,
            DossierMedical.docteur_id == docteur_id,
        )
        .first()
    )

    if dossier:
        db.add(
            Document(
                patient_id=data.patient_id,
                consultation_id=data.consultation_id,
                nom="Ordonnance médicale",
                type="ORDONNANCE",
                contenu="Ordonnance:\n" + "\n".join(contenu_lignes),
            )
        )

    db.commit()

    ordonnance = (
        db.query(Ordonnance)
        .options(selectinload(Ordonnance.lignes))
        .filter(Ordonnance.id == ordonnance.id)
        .first()
    )

    return ordonnance


@router.put(
    "/{docteur_id}/ordonnances/{ordonnance_id}",
    response_model=OrdonnanceResponse,
)
def update_ordonnance(
    docteur_id: UUID,
    ordonnance_id: UUID,
    data: OrdonnanceUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_docteur_access(current_user, docteur_id, db)

    ordonnance = (
        db.query(Ordonnance)
        .options(selectinload(Ordonnance.lignes))
        .filter(
            Ordonnance.id == ordonnance_id,
            Ordonnance.docteur_id == docteur_id,
        )
        .first()
    )

    if not ordonnance:
        raise HTTPException(status_code=404, detail="Ordonnance introuvable")

    if data.notes is not None:
        ordonnance.notes = data.notes

    should_update_lignes = data.lignes is not None or data.medicament is not None

    if should_update_lignes:
        db.query(OrdonnanceLigne).filter(
            OrdonnanceLigne.ordonnance_id == ordonnance.id
        ).delete(synchronize_session=False)

        nouvelles_lignes = list(data.lignes or [])

        if not nouvelles_lignes and data.medicament:
            nouvelles_lignes.append(
                {
                    "medicament": data.medicament,
                    "dosage": data.dosage,
                    "duree": data.duree,
                }
            )

        for ligne in nouvelles_lignes:
            medicament = get_ligne_value(ligne, "medicament")
            dosage = get_ligne_value(ligne, "dosage")
            frequence = get_ligne_value(ligne, "frequence")
            duree = get_ligne_value(ligne, "duree")

            if not medicament or not str(medicament).strip():
                continue

            db.add(
                OrdonnanceLigne(
                    ordonnance_id=ordonnance.id,
                    medicament=str(medicament).strip(),
                    dosage=str(dosage).strip() if dosage else None,
                    frequence=str(frequence).strip() if frequence else None,
                    duree=duree,
                )
            )

    db.commit()

    ordonnance = (
        db.query(Ordonnance)
        .options(selectinload(Ordonnance.lignes))
        .filter(Ordonnance.id == ordonnance_id)
        .first()
    )

    return ordonnance


@router.delete(
    "/{docteur_id}/ordonnances/{ordonnance_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_ordonnance(
    docteur_id: UUID,
    ordonnance_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_docteur_access(current_user, docteur_id, db)

    ordonnance = (
        db.query(Ordonnance)
        .filter(
            Ordonnance.id == ordonnance_id,
            Ordonnance.docteur_id == docteur_id,
        )
        .first()
    )

    if not ordonnance:
        raise HTTPException(status_code=404, detail="Ordonnance introuvable")

    db.delete(ordonnance)
    db.commit()