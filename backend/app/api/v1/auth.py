"""
api/v1/auth.py
--------------
Routes complètes du module authentification.

  POST   /api/v1/auth/register          → Inscription (DOCTEUR ou ASSISTANT)
  POST   /api/v1/auth/login             → Connexion (tous rôles)
  POST   /api/v1/auth/refresh           → Renouveler le token
  GET    /api/v1/auth/me                → Mon profil (protégé)
  PUT    /api/v1/auth/me                → Modifier mon profil (protégé)
  POST   /api/v1/auth/change-password   → Changer mon mot de passe (protégé)
  POST   /api/v1/auth/forgot-password   → Demander réinitialisation
  POST   /api/v1/auth/reset-password    → Réinitialiser avec token
  DELETE /api/v1/auth/me                → Supprimer mon compte (protégé)
"""

import logging
import os
import re
import uuid
import unicodedata
from uuid import uuid4
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status, Request, UploadFile, File, Form
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer, OAuth2PasswordBearer
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
import httpx

from app.core.database import get_db
from app.core.config import settings
from app.core.limiter import limiter
from app.schemas.auth import (
    RegisterRequest, RegisterResponse,
    LoginRequest, TokenResponse,
    RefreshRequest, UserInfo,
    UpdateProfileRequest, UpdateProfileResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest, ForgotPasswordResponse,
    ResetPasswordRequest, ResetPasswordResponse,
    DeleteAccountRequest, DeleteAccountResponse,
)
from app.services.auth_service import AuthService
from app.models.docteur import Docteur
from app.models.assistant import Assistant, StatutAssistant
from app.models.notification import Notification

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentification"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
http_bearer = HTTPBearer()

SUPABASE_URL = settings.SUPABASE_URL.rstrip("/")
SUPABASE_KEY = settings.SUPABASE_SERVICE_KEY or settings.SUPABASE_KEY
BUCKET_DOCS = settings.SUPABASE_VERIFICATION_BUCKET or "documents-verification"

if not SUPABASE_URL.startswith(("http://", "https://")):
    raise RuntimeError("SUPABASE_URL must start with http:// or https://")

if not SUPABASE_KEY:
    raise RuntimeError("SUPABASE_SERVICE_KEY or SUPABASE_KEY is missing")


def _create_token_response(token_data: dict, refresh_token: str) -> JSONResponse:
    response = JSONResponse(
        content={
            "access_token": token_data["access_token"],
            "token_type":   token_data["token_type"],
            "expires_in":   token_data["expires_in"],
            "role":         token_data["role"],
        }
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="lax",
        max_age=7 * 24 * 60 * 60,
    )
    return response


# ── Dependencies ───────────────────────────────────────────────────────────────

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(http_bearer),
    db: Session = Depends(get_db),
) -> dict:
    token = credentials.credentials
    return AuthService(db).get_current_user(token)


def require_role(*roles: str):
    def _check(current_user: dict = Depends(get_current_user)):
        if current_user["role"].upper() not in [r.upper() for r in roles]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Accès réservé aux rôles : {', '.join(roles)}",
            )
        return current_user
    return _check


# ── POST /register ─────────────────────────────────────────────────────────────

@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="S'inscrire",
)
async def register(data: RegisterRequest, db: Session = Depends(get_db)):
    return RegisterResponse(**await AuthService(db).register(data))


# ── GET /verify-email ──────────────────────────────────────────────────────────

@router.get("/verify-email", summary="Vérifier l'email")
async def verify_email(token: str, db: Session = Depends(get_db)):
    from app.models.utilisateur import Utilisateur
    from app.services.email_service import send_compte_suspendu_email

    user = db.query(Utilisateur).filter(
        Utilisateur.email_verification_token == token
    ).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token invalide ou expiré."
        )

    user.email_verified = True
    user.email_verification_token = None
    db.commit()

    try:
        await send_compte_suspendu_email(
            email=user.email,
            prenom=user.prenom,
            nom=user.nom,
        )
        logger.info(f"📧 Email suspendu envoyé à {user.email}")
    except Exception as e:
        logger.error(f"❌ Erreur envoi email suspendu : {e}")

    return {
        "message": "Email vérifié avec succès. Votre dossier est en cours d'examen (48h max)."
    }


# ── POST /login ────────────────────────────────────────────────────────────────

@router.post("/login", summary="Se connecter")
@limiter.limit(settings.LOGIN_RATE_LIMIT)
def login(request: Request, data: LoginRequest, db: Session = Depends(get_db)):
    result = AuthService(db).login(data)

    if result.get("role", "").upper() == "ASSISTANT":
        from app.models.utilisateur import Utilisateur

        utilisateur = db.query(Utilisateur).filter(
            Utilisateur.email == data.username
        ).first()

        assistant = None
        if utilisateur:
            assistant = db.query(Assistant).filter(
                Assistant.id == utilisateur.id
            ).first()

        if assistant:
            # ── Vérifications d'accès ─────────────────────────────────────────

            # Pas encore lié à un médecin OU pas encore activé
            if not assistant.doctor_related_id or assistant.statut != StatutAssistant.ACTIF:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Votre compte n'est pas encore activé par un médecin.",
                )

            # Compte suspendu
            if assistant.statut == StatutAssistant.SUSPENDU:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Votre compte est inactif pour le moment. Contactez votre médecin pour le réactiver.",
                )

            # Mode assistant désactivé par le médecin
            docteur = db.query(Docteur).filter(
                Docteur.id == assistant.doctor_related_id
            ).first()
            if docteur and not docteur.mode_assistant:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="L'accès assistant est actuellement désactivé par votre médecin. Veuillez le contacter.",
                )

            # ── Notification ASSISTANTE_CONNECTEE (première connexion) ────────
            # Requiert : ALTER TABLE assistants ADD COLUMN IF NOT EXISTS
            #            premiere_connexion BOOLEAN DEFAULT TRUE;
            try:
                if (
                    assistant.statut == StatutAssistant.ACTIF
                    and assistant.doctor_related_id
                    and getattr(assistant, "premiere_connexion", False)
                ):
                    prenom = (result.get("prenom") or "") if utilisateur is None else (utilisateur.prenom or "")
                    nom    = (result.get("nom")    or "") if utilisateur is None else (utilisateur.nom    or "")

                    db.add(Notification(
                        id=uuid.uuid4(),
                        recipient_id=assistant.doctor_related_id,
                        message=(
                            f"Votre assistante {prenom} {nom} "
                            f"vient de se connecter pour la première fois."
                        ),
                        type="ASSISTANTE_CONNECTEE",
                        date_envoi=date.today(),
                        lu=False,
                    ))
                    assistant.premiere_connexion = False
                    db.commit()
                    logger.info(
                        f"🔔 Notification ASSISTANTE_CONNECTEE → médecin {assistant.doctor_related_id}"
                    )
            except Exception as e:
                # Ne jamais bloquer le login pour une notif
                logger.error(f"❌ Erreur notification ASSISTANTE_CONNECTEE : {e}")
                db.rollback()

    refresh_token = result.pop("refresh_token")
    return _create_token_response(result, refresh_token)


# ── POST /refresh ──────────────────────────────────────────────────────────────

@router.post("/refresh", summary="Renouveler l'access token")
@limiter.limit("10/minute")
def refresh(request: Request, db: Session = Depends(get_db)):
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token not found. Make sure cookies are enabled.",
        )
    result = AuthService(db).refresh(refresh_token)
    new_refresh_token = result.pop("refresh_token")
    return _create_token_response(result, new_refresh_token)


# ── GET /me ────────────────────────────────────────────────────────────────────

@router.get("/me", response_model=UserInfo, summary="Mon profil")
def get_me(current_user: dict = Depends(get_current_user)):
    return UserInfo(**current_user)


# ── PUT /me ────────────────────────────────────────────────────────────────────

@router.put("/me", response_model=UpdateProfileResponse, summary="Modifier mon profil")
def update_me(
    data: UpdateProfileRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return UpdateProfileResponse(
        **AuthService(db).update_profile(current_user["user_id"], data)
    )


# ── POST /change-password ──────────────────────────────────────────────────────

@router.post(
    "/change-password",
    status_code=status.HTTP_200_OK,
    summary="Changer mon mot de passe",
)
def change_password(
    data: ChangePasswordRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return AuthService(db).change_password(current_user["user_id"], data)


# ── POST /forgot-password ──────────────────────────────────────────────────────

@router.post(
    "/forgot-password",
    response_model=ForgotPasswordResponse,
    summary="Mot de passe oublié",
)
@limiter.limit(settings.FORGOT_PASSWORD_RATE_LIMIT)
async def forgot_password(
    request: Request,
    data: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    return await AuthService(db).forgot_password(data)


# ── POST /reset-password ───────────────────────────────────────────────────────

@router.post(
    "/reset-password",
    response_model=ResetPasswordResponse,
    summary="Réinitialiser le mot de passe",
)
@limiter.limit(settings.RESET_PASSWORD_RATE_LIMIT)
def reset_password(
    request: Request,
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    return ResetPasswordResponse(**AuthService(db).reset_password(data))


# ── DELETE /me ─────────────────────────────────────────────────────────────────

@router.delete(
    "/me",
    response_model=DeleteAccountResponse,
    summary="Supprimer mon compte",
)
def delete_me(
    data: DeleteAccountRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return DeleteAccountResponse(
        **AuthService(db).delete_account(current_user["user_id"], data)
    )


# ── POST /me/avatar ────────────────────────────────────────────────────────────

@router.post("/me/avatar", summary="Uploader ma photo de profil")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from app.core.supabase import upload_photo_profil

    allowed_types = ["image/jpeg", "image/png", "image/webp"]
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format non supporté. Utilisez JPG, PNG ou WEBP",
        )

    file_content = await file.read()
    if len(file_content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fichier trop volumineux (max 5MB)",
        )

    ext      = (file.filename or "photo.jpg").rsplit(".", 1)[-1]
    user_id  = current_user["user_id"]
    role     = current_user["role"].upper()
    filename = f"{user_id}.{ext}"

    avatar_url = upload_photo_profil(file_content, filename, file.content_type)

    if role == "DOCTEUR":
        user = db.query(Docteur).filter(Docteur.id == user_id).first()
    elif role == "ASSISTANT":
        user = db.query(Assistant).filter(Assistant.id == user_id).first()
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Rôle non supporté",
        )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur introuvable",
        )

    user.avatar_url = avatar_url
    db.commit()

    return {"avatar_url": avatar_url}


# ── POST /logout ───────────────────────────────────────────────────────────────

@router.post("/logout", summary="Se déconnecter")
def logout():
    response = JSONResponse(content={"message": "Déconnexion réussie"})
    response.delete_cookie(
        key="refresh_token",
        httponly=True,
        samesite="lax",
    )
    return response


# ── Supabase Storage helpers ───────────────────────────────────────────────────
def clean_storage_filename(filename: str | None) -> str:
    filename = os.path.basename(filename or "document")
    name, ext = os.path.splitext(filename)

    name = unicodedata.normalize("NFKD", name)
    name = name.encode("ascii", "ignore").decode("ascii")

    ext = unicodedata.normalize("NFKD", ext)
    ext = ext.encode("ascii", "ignore").decode("ascii").lower()

    name = re.sub(r"[^A-Za-z0-9._-]+", "_", name)
    name = name.strip("._-")

    if not name:
        name = "document"

    if ext not in [".pdf", ".png", ".jpg", ".jpeg"]:
        ext = ".bin"

    return f"{name}{ext}"

async def upload_doc_supabase(file: UploadFile, docteur_id: str, doc_type: str) -> str:
    if not file:
        return None

    allowed_types = {
        "application/pdf",
        "image/png",
        "image/jpeg",
        "image/jpg",
    }

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Type de fichier non autorisé pour {doc_type}. Utilisez PDF, PNG ou JPG.",
        )

    content = await file.read()

    max_size = 10 * 1024 * 1024  # 10 MB
    if len(content) > max_size:
        raise HTTPException(
            status_code=400,
            detail=f"Le fichier {doc_type} dépasse 10 MB. Veuillez compresser le fichier.",
        )

    safe_filename = clean_storage_filename(file.filename)
    unique_name = f"{doc_type}_{uuid4().hex}_{safe_filename}"
    path = f"docteurs/{docteur_id}/{unique_name}"

    timeout = httpx.Timeout(
        connect=15.0,
        read=120.0,
        write=120.0,
        pool=15.0,
    )

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            res = await client.put(
                f"{SUPABASE_URL}/storage/v1/object/{BUCKET_DOCS}/{path}",
                headers={
                    "apikey": SUPABASE_KEY,
                    "Authorization": f"Bearer {SUPABASE_KEY}",
                    "Content-Type": file.content_type or "application/octet-stream",
                    "x-upsert": "true",
                },
                content=content,
            )

        if res.status_code not in (200, 201):
            raise HTTPException(
                status_code=502,
                detail=f"Erreur upload Supabase pour {doc_type}: {res.status_code} - {res.text}",
            )

        return f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET_DOCS}/{path}"

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail=f"Timeout pendant l'upload du fichier {doc_type}. Essayez avec un fichier plus petit ou vérifiez Supabase Storage.",
        )

    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Erreur réseau Supabase pendant l'upload du fichier {doc_type}: {str(exc)}",
        )


# ── POST /register-medecin ────────────────────────────────────────────────────

@router.post(
    "/register-medecin",
    status_code=status.HTTP_201_CREATED,
    summary="Inscription médecin avec documents",
)
async def register_medecin(
    nom:          str        = Form(...),
    prenom:       str        = Form(...),
    email:        str        = Form(...),
    mot_de_passe: str        = Form(...),
    specialite:   str        = Form(...),
    rpps:         str        = Form(...),
    hopital:      str        = Form(...),
    addresse:     str        = Form(...),
    telephone:    str        = Form(...),
    ordre:        str        = Form(...),
    experience:   int        = Form(...),
    description:  str        = Form(""),
    latitude:     float | None = Form(None),
    longitude:    float | None = Form(None),
    doc_diplome:        UploadFile = File(...),
    doc_ordre_medecins: UploadFile = File(...),
    doc_passeport:      UploadFile = File(...),
    doc_justificatif:   UploadFile = File(...),
    db: Session = Depends(get_db),
):
    from app.core.security import hash_password
    from app.repositories.utilisateur_repo import UtilisateurRepository
    from app.services.email_service import send_verification_email
    from datetime import datetime, timezone

    repo = UtilisateurRepository(db)
    if repo.email_exists(email):
        raise HTTPException(status_code=409, detail="Un compte avec cet email existe déjà.")

    existing_rpps = db.query(Docteur).filter(Docteur.rpps == rpps).first()
    if existing_rpps:
        raise HTTPException(status_code=409, detail="Ce numéro RPPS est déjà utilisé.")

    allowed = {"application/pdf", "image/jpeg", "image/png", "image/webp"}
    for doc, name in [
        (doc_diplome,        "Diplôme"),
        (doc_ordre_medecins, "Attestation Ordre"),
        (doc_passeport,      "Passeport"),
        (doc_justificatif,   "Justificatif d'exercice"),
    ]:
        if doc.content_type not in allowed:
            raise HTTPException(
                status_code=400,
                detail=f"{name} : format non supporté (PDF, JPG, PNG uniquement)."
            )

    docteur_id         = uuid.uuid4()
    hashed             = hash_password(mot_de_passe)
    verification_token = str(uuid.uuid4())

    docteur = Docteur(
        id=docteur_id,
        nom=nom,
        prenom=prenom,
        email=email,
        mot_de_passe=hashed,
        role="DOCTEUR",
        specialite=specialite,
        rpps=rpps,
        hopital=hopital,
        addresse=addresse,
        telephone=telephone,
        ordre=ordre,
        experience=experience,
        description=description or None,
        latitude=latitude,
        longitude=longitude,
        statut="SUSPENDU",
        email_verified=False,
        email_verification_token=verification_token,
    )
    db.add(docteur)
    db.commit()
    db.refresh(docteur)

    did = str(docteur_id)
    docteur.doc_diplome        = await upload_doc_supabase(doc_diplome,        did, "diplome")
    docteur.doc_ordre_medecins = await upload_doc_supabase(doc_ordre_medecins, did, "ordre_medecins")
    docteur.doc_passeport      = await upload_doc_supabase(doc_passeport,      did, "passeport")
    docteur.doc_justificatif   = await upload_doc_supabase(doc_justificatif,   did, "justificatif")
    db.commit()

    try:
        await send_verification_email(
            email=email,
            prenom=prenom,
            verification_token=verification_token,
        )
        logger.info(f"📧 Email vérification envoyé à {email}")
    except Exception as e:
        logger.error(f"❌ Erreur envoi email vérification à {email} : {e}")

    db.add(Notification(
        recipient_id=docteur_id,
        message=(
            f"Nouvelle demande d'inscription : Dr. {prenom} {nom} "
            f"({specialite}) — en attente de vérification."
        ),
        type="DEMANDE_VERIFICATION",
        date_envoi=datetime.now(timezone.utc),
        lu=False,
    ))
    db.add(Notification(
        recipient_id=docteur_id,
        message=(
            "Votre compte est en cours de vérification. "
            "L'équipe NavinMed examinera vos documents sous 48h."
        ),
        type="COMPTE_EN_ATTENTE",
        date_envoi=datetime.now(timezone.utc),
        lu=False,
    ))
    db.commit()

    return {
        "message": "Inscription soumise. Veuillez vérifier votre email pour continuer.",
        "statut":  "SUSPENDU",
        "docteur_id": did,
        "location_set": bool(latitude is not None and longitude is not None),
    }