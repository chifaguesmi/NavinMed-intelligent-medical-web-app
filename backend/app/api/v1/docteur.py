from uuid import UUID
import uuid

import requests
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.v1.auth import require_role
from app.core.config import settings
from app.core.database import get_db
from app.models.assistant import Assistant, StatutAssistant
from app.models.avis import Avis
from app.models.docteur import Docteur
from app.schemas.docteur import DocteurOut, DocteurProfil, DocteurUpdate

router = APIRouter(prefix="/docteurs", tags=["Docteurs"])


class ModeAssistantUpdate(BaseModel):
    mode: bool


def _storage_key() -> str:
    return settings.SUPABASE_SERVICE_KEY or settings.SUPABASE_KEY or settings.SUPABASE_ANON_KEY


def _assert_self_docteur(docteur_id: UUID, current_user: dict):
    if current_user["role"].upper() != "DOCTEUR" or str(current_user["user_id"]) != str(docteur_id):
        raise HTTPException(status_code=403, detail="Accès réservé au médecin propriétaire du profil")


@router.get("", response_model=list[DocteurOut])
def get_all_docteurs(db: Session = Depends(get_db)):
    docteurs = db.query(Docteur).filter(Docteur.statut == "ACCEPTE").all()
    for docteur in docteurs:
        moyenne = db.query(func.avg(Avis.note)).filter(Avis.docteur_id == docteur.id).scalar()
        docteur.moyenne_avis = round(float(moyenne), 1) if moyenne else None
    return docteurs


@router.get("/{docteur_id}/assistants")
def get_assistants(docteur_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    if current_user["role"].upper() == "DOCTEUR" and str(current_user["user_id"]) != str(docteur_id):
        raise HTTPException(status_code=403, detail="Accès refusé")
    if current_user["role"].upper() == "ASSISTANT":
        assistant = db.query(Assistant).filter(Assistant.id == current_user["user_id"]).first()
        if not assistant or str(assistant.doctor_related_id) != str(docteur_id):
            raise HTTPException(status_code=403, detail="Accès refusé")
    return db.query(Assistant).filter(
        Assistant.doctor_related_id == docteur_id,
        Assistant.statut == StatutAssistant.ACTIF,
    ).all()


@router.patch("/{docteur_id}/mode-assistant")
def toggle_mode_assistant(
    docteur_id: UUID,
    body: ModeAssistantUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    _assert_self_docteur(docteur_id, current_user)
    docteur = db.query(Docteur).filter(Docteur.id == docteur_id).first()
    if not docteur:
        raise HTTPException(status_code=404, detail="Médecin introuvable")
    docteur.mode_assistant = body.mode
    db.commit()
    db.refresh(docteur)
    return {"mode_assistant": docteur.mode_assistant}


@router.post("/{docteur_id}/photo")
async def upload_photo(
    docteur_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    _assert_self_docteur(docteur_id, current_user)
    docteur = db.query(Docteur).filter(Docteur.id == docteur_id).first()
    if not docteur:
        raise HTTPException(status_code=404, detail="Médecin introuvable")
    file_bytes = await file.read()
    filename = file.filename or "photo"
    file_ext = filename.rsplit(".", 1)[-1] if "." in filename else "jpg"
    file_name = f"photos/{docteur_id}/{uuid.uuid4()}.{file_ext}"
    upload_url = f"{settings.SUPABASE_URL}/storage/v1/object/avatars/{file_name}"
    response = requests.post(
        upload_url,
        data=file_bytes,
        headers={"Authorization": f"Bearer {_storage_key()}", "Content-Type": file.content_type or "image/jpeg"},
    )
    if response.status_code not in (200, 201):
        raise HTTPException(status_code=500, detail=f"Upload échoué: {response.text}")
    photo_url = f"{settings.SUPABASE_URL}/storage/v1/object/public/avatars/{file_name}"
    docteur.avatar_url = photo_url
    db.commit()
    db.refresh(docteur)
    return {"avatar_url": photo_url}


@router.get("/{docteur_id}", response_model=DocteurProfil)
def get_docteur(docteur_id: UUID, db: Session = Depends(get_db)):
    docteur = db.query(Docteur).filter(Docteur.id == docteur_id).first()
    if not docteur:
        raise HTTPException(status_code=404, detail="Médecin introuvable")
    return docteur


@router.patch("/{docteur_id}", response_model=DocteurProfil)
def update_docteur(
    docteur_id: UUID,
    payload: DocteurUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    _assert_self_docteur(docteur_id, current_user)
    docteur = db.query(Docteur).filter(Docteur.id == docteur_id).first()
    if not docteur:
        raise HTTPException(status_code=404, detail="Médecin introuvable")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(docteur, field, value)
    db.commit()
    db.refresh(docteur)
    return docteur


async def _upload_docteur_image(docteur_id: UUID, file: UploadFile, folder: str, db_field: str, db: Session):
    allowed = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Format non supporté (JPG, PNG, WEBP)")
    file_bytes = await file.read()
    if len(file_bytes) > 3 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Fichier trop volumineux (max 3MB)")
    file_ext = (file.filename or f"{folder}.png").rsplit(".", 1)[-1]
    file_name = f"{folder}/{docteur_id}/{folder}.{file_ext}"
    upload_url = f"{settings.SUPABASE_URL}/storage/v1/object/avatars/{file_name}"
    response = requests.put(
        upload_url,
        data=file_bytes,
        headers={
            "Authorization": f"Bearer {_storage_key()}",
            "Content-Type": file.content_type or "image/png",
            "x-upsert": "true",
        },
    )
    if response.status_code not in (200, 201):
        raise HTTPException(status_code=500, detail=f"Upload {folder} échoué: {response.text}")
    url = f"{settings.SUPABASE_URL}/storage/v1/object/public/avatars/{file_name}"
    docteur = db.query(Docteur).filter(Docteur.id == docteur_id).first()
    if not docteur:
        raise HTTPException(status_code=404, detail="Médecin introuvable")
    setattr(docteur, db_field, url)
    db.commit()
    return url


@router.post("/{docteur_id}/signature")
async def upload_signature(
    docteur_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    _assert_self_docteur(docteur_id, current_user)
    signature_url = await _upload_docteur_image(docteur_id, file, "signatures", "signature_url", db)
    return {"signature_url": signature_url}


@router.post("/{docteur_id}/cachet")
async def upload_cachet(
    docteur_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    _assert_self_docteur(docteur_id, current_user)
    cachet_url = await _upload_docteur_image(docteur_id, file, "cachets", "cachet_url", db)
    return {"cachet_url": cachet_url}
