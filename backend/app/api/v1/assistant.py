from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from uuid import UUID
from datetime import datetime, timezone
from typing import List
from pathlib import Path
from pydantic import BaseModel, EmailStr
from app.models.message import Message
import uuid
import secrets
import string
import logging
from app.core.database import get_db
from app.models.assistant import Assistant, StatutAssistant
from app.models.utilisateur import Utilisateur
from app.models.notification import Notification
from app.schemas.assistant import AssistantProfil, AssistantUpdate
from app.api.v1.auth import require_role

router = APIRouter(prefix="/assistants", tags=["Assistant Médical"])

UPLOAD_DIR = Path("uploads/assistants")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

logger = logging.getLogger(__name__)


def _assert_docteur_owns_assistant(current_user: dict, assistant: Assistant):
    if current_user["role"].upper() != "DOCTEUR" or str(assistant.doctor_related_id) != str(current_user["user_id"]):
        raise HTTPException(status_code=403, detail="Cet assistant n'est pas rattaché à votre compte.")


def _assert_can_access_assistant(current_user: dict, assistant: Assistant):
    role = current_user["role"].upper()
    if role == "DOCTEUR" and str(assistant.doctor_related_id) == str(current_user["user_id"]):
        return
    if role == "ASSISTANT" and str(assistant.id) == str(current_user["user_id"]):
        return
    if role == "ADMIN":  # ✅ Les ADMINs peuvent accéder à tous
        return
    raise HTTPException(status_code=403, detail="Accès refusé.")


def _generate_password(length: int = 12) -> str:
    """Génère un mot de passe sécurisé : lettres + chiffres + symboles."""
    alphabet = string.ascii_letters + string.digits + "!@#$%&*"
    password = [
        secrets.choice(string.ascii_uppercase),
        secrets.choice(string.ascii_lowercase),
        secrets.choice(string.digits),
        secrets.choice("!@#$%&*"),
    ]
    password += [secrets.choice(alphabet) for _ in range(length - 4)]
    secrets.SystemRandom().shuffle(password)
    return "".join(password)


# ── Schemas locaux ─────────────────────────────────────────────────────────────

class AjouterSecretaireRequest(BaseModel):
    nom: str
    prenom: str
    email: EmailStr
    telephone: str


class UpdateStatutRequest(BaseModel):
    statut: StatutAssistant  # "ACTIF" ou "SUSPENDU"


# ── POST ajouter-secretaire ────────────────────────────────────────────────────

@router.post("/docteur/{docteur_id}/ajouter-secretaire", status_code=201)
async def ajouter_secretaire(
    docteur_id: UUID,
    data: AjouterSecretaireRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    """
    Le médecin ajoute directement une secrétaire depuis son compte.
    - Crée le compte Utilisateur + Assistant avec statut ACTIF
    - Génère un mot de passe aléatoire
    - Envoie un email à la secrétaire (accès + mot de passe)
    - Envoie un email au médecin (confirmation + credentials)
    """
    from app.core.security import hash_password
    from app.models.docteur import Docteur
    from app.models.message import Message
    from app.repositories.utilisateur_repo import UtilisateurRepository
    from app.services.email_service import (
        send_assistant_accepte_email,
        send_docteur_assistant_info_email,
    )

    # ── Vérifications ──────────────────────────────────────────────────────
    docteur = db.query(Docteur).filter(Docteur.id == docteur_id).first()
    if not docteur:
        raise HTTPException(status_code=404, detail="Médecin introuvable")

    if str(current_user["user_id"]) != str(docteur_id):
        raise HTTPException(
            status_code=403,
            detail="Vous ne pouvez ajouter des secrétaires qu'à votre propre compte."
        )

    docteur_user = db.query(Utilisateur).filter(Utilisateur.id == docteur_id).first()
    if not docteur_user:
        raise HTTPException(status_code=404, detail="Compte médecin introuvable")

    repo = UtilisateurRepository(db)
    if repo.email_exists(data.email):
        raise HTTPException(status_code=409, detail="Un compte avec cet email existe déjà.")

    # ── Création du compte ─────────────────────────────────────────────────
    plain_password = _generate_password(12)
    hashed = hash_password(plain_password)
    assistant_id = uuid.uuid4()
    nom_docteur = f"Dr. {docteur_user.prenom} {docteur_user.nom}"

    assistant = Assistant(
        id=assistant_id,
        # champs Utilisateur (parent)
        nom=data.nom,
        prenom=data.prenom,
        email=data.email,
        mot_de_passe=hashed,
        role="ASSISTANT",
        email_verified=True,
        specialite="Secrétariat médical",
        doctor_related_id=docteur_id,
        statut=StatutAssistant.ACTIF,
        telephone=data.telephone,
    )
    db.add(assistant)
    db.flush()

    # Notification au médecin
    db.add(Notification(
        recipient_id=docteur_id,
        message=f"La secrétaire {data.prenom} {data.nom} a été ajoutée à votre équipe.",
        type="ASSISTANT_AJOUTE",
        date_envoi=datetime.now(timezone.utc),
        lu=False,
    ))

    # Notification à la secrétaire
    db.add(Notification(
        recipient_id=assistant_id,
        message=f"Bienvenue ! Vous avez été ajouté(e) à l'équipe de {nom_docteur}.",
        type="ASSISTANT_AJOUTE",
        date_envoi=datetime.now(timezone.utc),
        lu=False,
    ))

    # Message de bienvenue du médecin
    db.add(Message(
        id=uuid.uuid4(),
        sender_id=docteur_id,
        recipient_id=assistant_id,
        content=f"Bienvenue dans l'équipe, {data.prenom} ! 🎉",
        timestamp=datetime.now(timezone.utc),
        seen=False,
        edited=False,
    ))

    db.commit()
    logger.info(f" Secrétaire {data.email} créée par Dr. {docteur_user.nom}")

    # ── Emails ─────────────────────────────────────────────────────────────
    try:
        await send_assistant_accepte_email(
            email=data.email,
            prenom=data.prenom,
            nom=data.nom,
            mot_de_passe=plain_password,
            nom_docteur=nom_docteur,
        )
        logger.info(f"📧 Email accès envoyé à la secrétaire {data.email}")
    except Exception as e:
        logger.error(f" Échec email secrétaire {data.email}: {e}")

    try:
        await send_docteur_assistant_info_email(
            email_docteur=docteur_user.email,
            prenom_docteur=docteur_user.prenom,
            nom_docteur=docteur_user.nom,
            prenom_assistant=data.prenom,
            nom_assistant=data.nom,
            email_assistant=data.email,
            mot_de_passe=plain_password,
        )
        logger.info(f"📧 Email confirmation envoyé au médecin {docteur_user.email}")
    except Exception as e:
        logger.error(f" Échec email médecin {docteur_user.email}: {e}")

    return {
        "message": f"Secrétaire {data.prenom} {data.nom} ajoutée avec succès.",
        "assistant_id": str(assistant_id),
        "email": data.email,
        "statut": "ACTIF",
    }


# ── PATCH statut (ACTIF / SUSPENDU) ───────────────────────────────────────────

@router.patch("/{assistant_id}/statut")
def update_statut(
    assistant_id: UUID,
    data: UpdateStatutRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    assistant = db.query(Assistant).filter(Assistant.id == assistant_id).first()
    if not assistant:
        raise HTTPException(status_code=404, detail="Assistant introuvable")
    _assert_docteur_owns_assistant(current_user, assistant)

    if assistant.statut == data.statut:
        raise HTTPException(
            status_code=400,
            detail=f"Assistant déjà en statut {data.statut.value}."
        )

    assistant.statut = data.statut
    db.commit()
    return {"message": "Statut mis à jour.", "statut": data.statut}


# ── GET assistants par docteur ─────────────────────────────────────────────────

@router.get("/docteur/{docteur_id}", response_model=List[AssistantProfil])
def get_assistants_by_docteur(
    docteur_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR", "ADMIN")),  # ✅ AJOUT : ADMIN
):
    # ✅ Les ADMINs peuvent accéder à tous les assistants
    if current_user["role"].upper() == "ADMIN":
        assistants = db.query(Assistant).filter(
            Assistant.doctor_related_id == docteur_id
        ).all()
        result = []
        for assistant in assistants:
            utilisateur = db.query(Utilisateur).filter(Utilisateur.id == assistant.id).first()
            if not utilisateur:
                continue
            photo_url = utilisateur.avatar_url if utilisateur.avatar_url else None
            result.append(AssistantProfil(
                id=assistant.id,
                nom=utilisateur.nom,
                prenom=utilisateur.prenom,
                email=utilisateur.email,
                specialite=assistant.specialite,
                doctor_related_id=assistant.doctor_related_id,
                statut=assistant.statut,
                avatar_url=photo_url,
            ))
        return result

    # Logique originale pour DOCTEUR et ASSISTANT
    if current_user["role"].upper() == "DOCTEUR" and str(current_user["user_id"]) != str(docteur_id):
        raise HTTPException(status_code=403, detail="Accès refusé.")
    if current_user["role"].upper() == "ASSISTANT":
        current_assistant = db.query(Assistant).filter(Assistant.id == current_user["user_id"]).first()
        if not current_assistant or str(current_assistant.doctor_related_id) != str(docteur_id):
            raise HTTPException(status_code=403, detail="Accès refusé.")

    assistants = db.query(Assistant).filter(
        Assistant.doctor_related_id == docteur_id
    ).all()

    result = []
    for assistant in assistants:
        utilisateur = db.query(Utilisateur).filter(Utilisateur.id == assistant.id).first()
        if not utilisateur:
            continue
        photo_url = utilisateur.avatar_url if utilisateur.avatar_url else None
        if not photo_url:
            files = list(UPLOAD_DIR.glob(f"assistant_{assistant.id}_*.*"))
            if files:
                latest = sorted(files, key=lambda f: f.stat().st_mtime, reverse=True)[0]
                photo_url = f"/uploads/assistants/{latest.name}"
        result.append(AssistantProfil(
            id=assistant.id,
            nom=utilisateur.nom,
            prenom=utilisateur.prenom,
            email=utilisateur.email,
            specialite=assistant.specialite,
            doctor_related_id=assistant.doctor_related_id,
            statut=assistant.statut,
            avatar_url=photo_url,
        ))
    return result


# ── GET profil ─────────────────────────────────────────────────────────────────

@router.get("/{assistant_id}/profil", response_model=AssistantProfil)
def get_profil(
    assistant_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR", "ADMIN")),  # ✅ AJOUT : ADMIN
):
    assistant = db.query(Assistant).filter(Assistant.id == assistant_id).first()
    if not assistant:
        raise HTTPException(status_code=404, detail="Assistant introuvable")
    _assert_can_access_assistant(current_user, assistant)

    utilisateur = db.query(Utilisateur).filter(Utilisateur.id == assistant_id).first()
    if not utilisateur:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")

    photo_url = utilisateur.avatar_url if utilisateur.avatar_url else None
    if not photo_url:
        possible_files = list(UPLOAD_DIR.glob(f"assistant_{assistant_id}_*.*"))
        if possible_files:
            file_path = sorted(possible_files, key=lambda f: f.stat().st_mtime, reverse=True)[0]
            photo_url = f"/uploads/assistants/{file_path.name}"

    return AssistantProfil(
        id=assistant.id,
        nom=utilisateur.nom,
        prenom=utilisateur.prenom,
        email=utilisateur.email,
        specialite=assistant.specialite,
        telephone=utilisateur.telephone,
        adresse=utilisateur.adresse,
        doctor_related_id=assistant.doctor_related_id,
        statut=assistant.statut,
        avatar_url=photo_url,
    )


# ── PUT profil ─────────────────────────────────────────────────────────────────

@router.put("/{assistant_id}/profil", response_model=AssistantProfil)
def update_profil(
    assistant_id: UUID,
    data: AssistantUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("ASSISTANT")),
):
    assistant = db.query(Assistant).filter(Assistant.id == assistant_id).first()
    if not assistant:
        raise HTTPException(status_code=404, detail="Assistant introuvable")
    _assert_can_access_assistant(current_user, assistant)

    utilisateur = db.query(Utilisateur).filter(Utilisateur.id == assistant_id).first()
    if not utilisateur:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")

    if data.nom is not None:        utilisateur.nom = data.nom
    if data.prenom is not None:     utilisateur.prenom = data.prenom
    if data.specialite is not None: assistant.specialite = data.specialite
    if data.telephone is not None:  utilisateur.telephone = data.telephone
    if data.adresse is not None:    utilisateur.adresse = data.adresse

    db.commit()
    db.refresh(assistant)

    photo_url = utilisateur.avatar_url if utilisateur.avatar_url else None
    if not photo_url:
        possible_files = list(UPLOAD_DIR.glob(f"assistant_{assistant_id}_*.*"))
        if possible_files:
            file_path = sorted(possible_files, key=lambda f: f.stat().st_mtime, reverse=True)[0]
            photo_url = f"/uploads/assistants/{file_path.name}"

    return AssistantProfil(
        id=assistant.id,
        nom=utilisateur.nom,
        prenom=utilisateur.prenom,
        email=utilisateur.email,
        specialite=assistant.specialite,
        telephone=utilisateur.telephone,
        adresse=utilisateur.adresse,
        doctor_related_id=assistant.doctor_related_id,
        statut=assistant.statut,
        avatar_url=photo_url,
    )


# ── POST photo profil ──────────────────────────────────────────────────────────

@router.post("/{assistant_id}/photo")
async def upload_photo_profil(
    assistant_id: UUID,
    photo: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR", "ADMIN")),  # ✅ AJOUT : ADMIN
):
    from app.core.supabase import upload_photo_profil as supabase_upload

    assistant = db.query(Assistant).filter(Assistant.id == assistant_id).first()
    if not assistant:
        raise HTTPException(status_code=404, detail="Assistant introuvable")
    _assert_can_access_assistant(current_user, assistant)

    utilisateur = db.query(Utilisateur).filter(Utilisateur.id == assistant_id).first()
    if not utilisateur:
        raise HTTPException(status_code=404, detail="Assistant introuvable")

    allowed_types = ["image/jpeg", "image/png", "image/webp"]
    if photo.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Format non supporté. Utilisez JPG, PNG ou WEBP")

    content = await photo.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Fichier trop volumineux (max 5MB)")

    try:
        ext = (photo.filename or "photo.jpg").rsplit(".", 1)[-1]
        filename = f"assistants/{assistant_id}.{ext}"
        avatar_url = supabase_upload(content, filename, photo.content_type)
        utilisateur.avatar_url = avatar_url
        db.commit()
        return {"avatar_url": avatar_url}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur upload: {str(e)}")


@router.post("/{assistant_id}/reset-password")
async def reset_assistant_password(
    assistant_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    from app.core.security import hash_password
    from app.models.docteur import Docteur
    from app.services.email_service import send_assistant_accepte_email

    assistant = db.query(Assistant).filter(Assistant.id == assistant_id).first()
    if not assistant:
        raise HTTPException(status_code=404, detail="Assistant introuvable")
    _assert_docteur_owns_assistant(current_user, assistant)

    utilisateur = db.query(Utilisateur).filter(Utilisateur.id == assistant_id).first()
    docteur = db.query(Docteur).filter(Docteur.id == current_user["user_id"]).first()
    if not utilisateur or not docteur:
        raise HTTPException(status_code=404, detail="Compte introuvable")

    plain_password = _generate_password(12)
    utilisateur.mot_de_passe = hash_password(plain_password)
    db.commit()

    try:
        await send_assistant_accepte_email(
            email=utilisateur.email,
            prenom=utilisateur.prenom,
            nom=utilisateur.nom,
            mot_de_passe=plain_password,
            nom_docteur=f"Dr. {docteur.prenom} {docteur.nom}",
        )
    except Exception as exc:
        logger.error("Failed to send assistant reset email: %s", exc)

    return {"message": "Mot de passe assistant réinitialisé."}


# ── DELETE assistant ───────────────────────────────────────────────────────────

@router.delete("/{assistant_id}")
def delete_assistant(
    assistant_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR", "ADMIN")),
):
    assistant = db.query(Assistant).filter(Assistant.id == assistant_id).first()
    if not assistant:
        raise HTTPException(status_code=404, detail="Assistant introuvable")
    _assert_can_access_assistant(current_user, assistant)

    utilisateur = db.query(Utilisateur).filter(Utilisateur.id == assistant_id).first()
    if not utilisateur:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")

    # ✅ CORRECTION : Supprimer TOUTES les dépendances AVANT de supprimer l'utilisateur

    # 1. Notifications où cet assistant est destinataire
    db.query(Notification).filter(Notification.recipient_id == assistant_id).delete(synchronize_session=False)

    # 2. Messages où cet assistant est destinataire OU expéditeur
    db.query(Message).filter(
        (Message.recipient_id == assistant_id) | (Message.sender_id == assistant_id)
    ).delete(synchronize_session=False)

    # 3. Nettoyer les fichiers
    for old_file in UPLOAD_DIR.glob(f"assistant_{assistant_id}_*.*"):
        old_file.unlink(missing_ok=True)

    # 4. Maintenant supprimer l'utilisateur
    db.delete(utilisateur)
    db.commit()

    return {"message": "Assistant supprimé avec succès"}