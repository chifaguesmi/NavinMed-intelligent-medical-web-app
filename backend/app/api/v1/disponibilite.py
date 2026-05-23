from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID
from datetime import date, datetime, timedelta

from app.core.database import get_db
from app.models.disponibilite import DisponibiliteDocteur
from app.models.rendez_vous import RendezVous
from app.schemas.disponibilite import DisponibiliteCreate, DisponibiliteResponse, CreneauResponse
from app.api.v1.auth import require_role

router = APIRouter(prefix="/disponibilites", tags=["Disponibilités"])

JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]


@router.get("/docteur/{docteur_id}", response_model=List[DisponibiliteResponse])
def get_disponibilites(docteur_id: UUID, db: Session = Depends(get_db)):
    return db.query(DisponibiliteDocteur).filter(
        DisponibiliteDocteur.docteur_id == docteur_id,
        DisponibiliteDocteur.actif == True
    ).all()


@router.post("/docteur/{docteur_id}", response_model=DisponibiliteResponse)
def create_disponibilite(
    docteur_id: UUID,
    data: DisponibiliteCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    dispo = DisponibiliteDocteur(
        docteur_id=docteur_id,
        jour_semaine=data.jour_semaine,
        heure_debut=data.heure_debut,
        heure_fin=data.heure_fin,
        duree_consultation=data.duree_consultation,
    )
    db.add(dispo)
    db.commit()
    db.refresh(dispo)
    return dispo


@router.delete("/{disponibilite_id}")
def delete_disponibilite(
    disponibilite_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    dispo = db.query(DisponibiliteDocteur).filter(
        DisponibiliteDocteur.id == disponibilite_id
    ).first()
    if not dispo:
        raise HTTPException(status_code=404, detail="Disponibilité introuvable")
    db.delete(dispo)
    db.commit()
    return {"message": "Disponibilité supprimée"}


@router.get("/docteur/{docteur_id}/creneaux")
def get_creneaux(
    docteur_id: UUID,
    date_rdv: date,
    db: Session = Depends(get_db),
):
    jour = date_rdv.weekday()

    dispo = db.query(DisponibiliteDocteur).filter(
        DisponibiliteDocteur.docteur_id == docteur_id,
        DisponibiliteDocteur.jour_semaine == jour,
        DisponibiliteDocteur.actif == True,
    ).first()

    if not dispo:
        return []

    creneaux = []
    current = datetime.combine(date_rdv, dispo.heure_debut)
    end = datetime.combine(date_rdv, dispo.heure_fin)
    delta = timedelta(minutes=dispo.duree_consultation)

    # ✅ EN_ATTENTE et CONFIRME considérés comme pris
    rdv_pris = db.query(RendezVous).filter(
        RendezVous.docteur_id == docteur_id,
        RendezVous.statut.in_(["EN_ATTENTE", "CONFIRME"]),
    ).all()

    heures_prises = set()
    for rdv in rdv_pris:
        if rdv.date_heure:
            # ✅ Supprimer timezone avant comparaison
            rdv_dt = rdv.date_heure.replace(tzinfo=None) if rdv.date_heure.tzinfo else rdv.date_heure
            if rdv_dt.date() == date_rdv:
                heures_prises.add(rdv_dt.strftime("%H:%M"))

    while current + delta <= end:
        heure_str = current.strftime("%H:%M")
        creneaux.append(CreneauResponse(
            heure=heure_str,
            disponible=heure_str not in heures_prises,
        ))
        current += delta

    return creneaux