import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.docteur import Docteur

router = APIRouter(prefix="/docteurs", tags=["Localisation médecins"])


class LocationUpdate(BaseModel):
    latitude: float
    longitude: float
    adresse: Optional[str] = None
    region: Optional[str] = None


@router.patch("/{docteur_id}/location")
def update_location(
    docteur_id: str,
    body: LocationUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"].upper() != "DOCTEUR" or str(current_user["user_id"]) != str(docteur_id):
        raise HTTPException(
            status_code=403,
            detail="Vous ne pouvez modifier que votre propre localisation",
        )

    doc = db.query(Docteur).filter(Docteur.id == docteur_id).first()

    if not doc:
        raise HTTPException(status_code=404, detail="Médecin introuvable")

    doc.latitude = body.latitude
    doc.longitude = body.longitude

    if body.adresse:
        doc.addresse = body.adresse

    if body.region:
        doc.region = body.region

    db.commit()
    db.refresh(doc)

    return {
        "ok": True,
        "latitude": doc.latitude,
        "longitude": doc.longitude,
        "adresse": getattr(doc, "addresse", None),
        "region": getattr(doc, "region", None),
    }


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    earth_radius_km = 6371.0

    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)

    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlng / 2) ** 2
    )

    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return earth_radius_km * c


@router.get("/nearby")
def get_nearby_doctors(
    lat: Optional[float] = Query(None),
    lng: Optional[float] = Query(None),
    radius_km: float = Query(50),
    db: Session = Depends(get_db),
):
    doctors = (
        db.query(Docteur)
        .filter(Docteur.statut == "ACCEPTE")
        .filter(Docteur.latitude.isnot(None))
        .filter(Docteur.longitude.isnot(None))
        .all()
    )

    results = []

    for doc in doctors:
        try:
            doc_lat = float(doc.latitude)
            doc_lng = float(doc.longitude)
        except (TypeError, ValueError):
            continue

        distance_km = None

        if lat is not None and lng is not None:
            distance_km = haversine_km(lat, lng, doc_lat, doc_lng)

            if distance_km > radius_km:
                continue

        results.append(
            {
                "id": str(doc.id),
                "nom": doc.nom,
                "prenom": doc.prenom,
                "email": doc.email,
                "specialite": doc.specialite,
                "adresse": getattr(doc, "addresse", None),
                "region": getattr(doc, "region", None),
                "latitude": doc_lat,
                "longitude": doc_lng,
                "distance_km": round(distance_km, 2) if distance_km is not None else None,
            }
        )

    if lat is not None and lng is not None:
        results.sort(
            key=lambda item: item["distance_km"] if item["distance_km"] is not None else 0
        )

    return results