"""
services/auth_service.py
"""

from datetime import timedelta, datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
import logging
import uuid

from app.core.security import (
    hash_password, verify_password,
    create_access_token, create_refresh_token, decode_token,
    verify_admin_password,
)
from app.core.config import settings
from app.repositories.utilisateur_repo import UtilisateurRepository
from app.models.docteur import Docteur
from app.models.assistant import Assistant
from app.schemas.auth import (
    RegisterRequest, LoginRequest,
    UpdateProfileRequest, ChangePasswordRequest,
    ForgotPasswordRequest, ResetPasswordRequest,
    DeleteAccountRequest,
)

logger = logging.getLogger("navinmed")


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = UtilisateurRepository(db)

    # ── Register ───────────────────────────────────────────────────────────────

    async def register(self, data: RegisterRequest) -> dict:
        if self.repo.email_exists(data.email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Un compte avec cet email existe déjà",
            )

        if data.role == "DOCTEUR":
            if not data.mot_de_passe:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Le mot de passe est obligatoire pour un médecin.",
                )

            champs_obligatoires = ["specialite", "rpps", "hopital", "addresse", "telephone", "ordre", "experience"]
            for champ in champs_obligatoires:
                if not getattr(data, champ, None):
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail=f"Le champ '{champ}' est obligatoire pour un DOCTEUR",
                    )

            hashed = hash_password(data.mot_de_passe)
            verification_token = str(uuid.uuid4())

            user = Docteur(
                nom=data.nom,
                prenom=data.prenom,
                email=data.email,
                mot_de_passe=hashed,
                role="DOCTEUR",
                specialite=data.specialite,
                rpps=data.rpps,
                hopital=data.hopital,
                addresse=data.addresse,
                telephone=data.telephone,
                ordre=data.ordre,
                experience=data.experience,
                description=data.description,
                statut="SUSPENDU",
                email_verified=False,
                email_verification_token=verification_token,
            )

        elif data.role == "ASSISTANT":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "L'inscription publique des assistants est désactivée. "
                    "Un médecin doit ajouter son assistant depuis son espace."
                ),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Rôle invalide. Valeurs acceptées : DOCTEUR, ASSISTANT",
            )

        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)

        # ── ASSISTANT : inscription publique désactivée ────────────────────
        if False and data.role == "ASSISTANT" and data.doctor_related_id:
            from app.models.notification import Notification
            from app.models.utilisateur import Utilisateur
            from app.services.email_service import send_assistant_en_attente_email

            # Notification in-app au médecin
            notification = Notification(
                recipient_id=data.doctor_related_id,
                message=f"L'assistant(e) {data.prenom} {data.nom} souhaite rejoindre votre équipe.",
                type="DEMANDE_ASSISTANT",
                date_envoi=datetime.now(timezone.utc),
                lu=False,
                assistant_id=user.id,
            )
            self.db.add(notification)
            self.db.commit()
            logger.info(f"📨 Notification envoyée au médecin {data.doctor_related_id}")

            # Email "en attente" à l'assistante
            docteur_user = self.db.query(Utilisateur).filter(
                Utilisateur.id == data.doctor_related_id
            ).first()
            nom_docteur = f"Dr. {docteur_user.prenom} {docteur_user.nom}" if docteur_user else "le médecin"

            try:
                await send_assistant_en_attente_email(
                    email=data.email,
                    prenom=data.prenom,
                    nom=data.nom,
                    nom_docteur=nom_docteur,
                )
                logger.info(f"📧 Email en attente envoyé à {data.email}")
            except Exception as e:
                logger.error(f"❌ Échec email en attente assistant : {e}")

        # ── DOCTEUR : email vérification ───────────────────────────────────
        if data.role == "DOCTEUR" and verification_token:
            from app.services.email_service import send_verification_email
            try:
                await send_verification_email(
                    email=data.email,
                    prenom=data.prenom,
                    verification_token=verification_token,
                )
                logger.info(f"📧 Email de vérification envoyé à {data.email}")
            except Exception as e:
                logger.error(f"❌ Erreur envoi email vérification : {e}")

        return {
            "user_id": str(user.id),
            "nom":     user.nom,
            "prenom":  user.prenom,
            "email":   user.email,
            "role":    user.role,
        }

    # ── Login ──────────────────────────────────────────────────────────────────

    def login(self, data: LoginRequest) -> dict:
        if data.username == settings.ADMIN_EMAIL:
            if not verify_admin_password(data.password):
                logger.warning(f"❌ Failed admin login attempt: {data.username}")
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Email ou mot de passe incorrect",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            logger.info(f"✅ Admin logged in: {data.username}")
            return {
                "access_token": create_access_token({"sub": "0", "email": settings.ADMIN_EMAIL, "role": "ADMIN"}),
                "refresh_token": create_refresh_token(user_id="0", role="ADMIN"),
                "token_type": "bearer",
                "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                "role": "ADMIN",
            }

        user = self.repo.get_by_email(data.username)
        if not user or not verify_password(data.password, user.mot_de_passe):
            logger.warning(f"❌ Failed login attempt: {data.username}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Email ou mot de passe incorrect",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if user.role == "DOCTEUR" and not getattr(user, "email_verified", True):
            logger.warning(f"⛔ Login bloqué — email non vérifié : {user.email}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Veuillez vérifier votre adresse email avant de vous connecter.",
            )

        if user.role == "DOCTEUR":
            docteur = self.db.query(Docteur).filter(Docteur.id == user.id).first()
            if docteur and docteur.statut == "SUSPENDU":
                logger.warning(f"⛔ Login bloqué — compte suspendu : {user.email}")
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Votre compte est en cours de vérification par l'équipe NavinMed (48h max).",
                )
            if docteur and docteur.statut == "REJETE":
                logger.warning(f"⛔ Login bloqué — compte rejeté : {user.email}")
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Votre compte a été rejeté. Veuillez contacter le support NavinMed.",
                )

        logger.info(f"✅ User logged in: {user.email}, role: {user.role}")
        return {
            "access_token": create_access_token({"sub": str(user.id), "email": user.email, "role": user.role}),
            "refresh_token": create_refresh_token(user_id=str(user.id), role=user.role),
            "token_type": "bearer",
            "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            "role": user.role,
        }

    # ── Refresh ────────────────────────────────────────────────────────────────

    def refresh(self, refresh_token: str) -> dict:
        payload = decode_token(refresh_token)
        if not payload or payload.get("type") != "refresh":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token invalide ou expiré",
            )

        user_id = payload["sub"]
        role    = payload["role"]

        if user_id == "0" and role == "ADMIN":
            return {
                "access_token": create_access_token({"sub": "0", "email": settings.ADMIN_EMAIL, "role": "ADMIN"}),
                "refresh_token": create_refresh_token(user_id="0", role="ADMIN"),
                "token_type": "bearer",
                "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                "role": "ADMIN",
            }

        user = self.repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Utilisateur introuvable")

        return {
            "access_token": create_access_token({"sub": str(user.id), "email": user.email, "role": user.role}),
            "refresh_token": create_refresh_token(user_id=str(user.id), role=user.role),
            "token_type": "bearer",
            "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            "role": user.role,
        }

    # ── Get current user ───────────────────────────────────────────────────────

    def get_current_user(self, token: str) -> dict:
        payload = decode_token(token)
        if not payload or payload.get("type") != "access":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token invalide ou expiré",
                headers={"WWW-Authenticate": "Bearer"},
            )

        user_id = payload["sub"]
        role    = payload["role"]

        if user_id == "0" and role == "ADMIN":
            return {
                "user_id": "admin",
                "nom":     settings.ADMIN_NOM,
                "prenom":  settings.ADMIN_PRENOM,
                "email":   settings.ADMIN_EMAIL,
                "role":    "ADMIN",
            }

        user = self.repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Utilisateur introuvable")

        user_data: dict = {
            "user_id":    str(user.id),
            "nom":        user.nom,
            "prenom":     user.prenom,
            "email":      user.email,
            "role":       user.role,
            "avatar_url": getattr(user, "avatar_url", None),
        }

        if user.role == "DOCTEUR":
            docteur = self.db.query(Docteur).filter(Docteur.id == user.id).first()
            if docteur:
                user_data.update({
                    "specialite":         docteur.specialite,
                    "hopital":            docteur.hopital,
                    "addresse":           docteur.addresse,
                    "telephone":          getattr(docteur, "telephone", None),
                    "description":        docteur.description,
                    "experience":         docteur.experience,
                    "rpps":               docteur.rpps,
                    "ordre":              docteur.ordre,
                    "statut":             docteur.statut,
                    "docs_visibles":      docteur.docs_visibles,
                    "signature_url":      docteur.signature_url,
                    "doc_diplome":        docteur.doc_diplome,
                    "doc_ordre_medecins": docteur.doc_ordre_medecins,
                    "doc_passeport":      docteur.doc_passeport,
                    "doc_justificatif":   docteur.doc_justificatif,
                })

        elif user.role == "ASSISTANT":
            assistant = self.db.query(Assistant).filter(Assistant.id == user.id).first()
            if assistant:
                user_data.update({
                    "specialite":        assistant.specialite,
                    "doctor_related_id": str(assistant.doctor_related_id) if assistant.doctor_related_id else None,
                    "statut":            assistant.statut.value if assistant.statut else None,
                })

        return user_data

    # ── Update profile ─────────────────────────────────────────────────────────

    def update_profile(self, user_id: str, data: UpdateProfileRequest) -> dict:
        user = self.repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable")

        if data.email and data.email != user.email:
            if self.repo.email_exists(data.email):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Cet email est déjà utilisé par un autre compte",
                )

        fields = [
            "nom", "prenom", "email", "specialite", "hopital",
            "addresse", "telephone", "description", "experience",
        ]
        for field in fields:
            value = getattr(data, field, None)
            if value is not None and hasattr(user, field):
                setattr(user, field, value)

        self.db.commit()
        self.db.refresh(user)

        return {
            "user_id": str(user.id),
            "nom":     user.nom,
            "prenom":  user.prenom,
            "email":   user.email,
            "role":    user.role,
        }

    # ── Change password ────────────────────────────────────────────────────────

    def change_password(self, user_id: str, data: ChangePasswordRequest) -> dict:
        user = self.repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable")

        if not verify_password(data.ancien_mot_de_passe, user.mot_de_passe):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Ancien mot de passe incorrect",
            )

        if data.ancien_mot_de_passe == data.nouveau_mot_de_passe:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Le nouveau mot de passe doit être différent de l'ancien",
            )

        user.mot_de_passe = hash_password(data.nouveau_mot_de_passe)
        self.db.commit()
        logger.info(f"✅ Password changed for user: {user.email}")

        return {"message": "Mot de passe changé avec succès"}

    # ── Forgot password ────────────────────────────────────────────────────────

    async def forgot_password(self, data: ForgotPasswordRequest) -> dict:
        from app.models.reset_token import ResetToken
        from app.core.security import _create_token
        from app.services.email_service import send_reset_password_email

        user = self.repo.get_by_email(data.email)

        if not user:
            return {"message": "Si cet email existe, un lien de réinitialisation a été envoyé"}

        reset_token = _create_token(
            data={"sub": str(user.id), "email": user.email},
            expires_delta=timedelta(minutes=15),
            token_type="reset",
        )

        expires_at = datetime.utcnow() + timedelta(minutes=15)
        reset_token_record = ResetToken(
            user_id=user.id,
            token=reset_token,
            expires_at=expires_at,
            used=False,
        )
        self.db.add(reset_token_record)
        self.db.commit()

        if settings.MAIL_PASSWORD and settings.MAIL_PASSWORD != "xxxx xxxx xxxx xxxx":
            try:
                await send_reset_password_email(
                    email=user.email,
                    prenom=user.prenom,
                    reset_token=reset_token,
                )
                logger.info(f"📧 Email de reset envoyé à {user.email}")
            except Exception as e:
                logger.error(f"❌ Failed to send reset email to {user.email}: {str(e)}")
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Impossible d'envoyer l'email de réinitialisation",
                )

        result = {"message": "Si cet email existe, un lien de réinitialisation a été envoyé"}

        if settings.DEBUG:
            result["reset_token"] = reset_token

        return result

    # ── Reset password ─────────────────────────────────────────────────────────

    def reset_password(self, data: ResetPasswordRequest) -> dict:
        from app.models.reset_token import ResetToken

        payload = decode_token(data.token)

        if not payload or payload.get("type") != "reset":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Token de réinitialisation invalide ou expiré",
            )

        reset_token_record = self.db.query(ResetToken).filter_by(
            token=data.token,
            user_id=payload["sub"],
        ).first()

        if not reset_token_record:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Token de réinitialisation invalide",
            )

        if reset_token_record.used:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ce lien de réinitialisation a déjà été utilisé",
            )

        if reset_token_record.expires_at < datetime.utcnow():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ce lien de réinitialisation a expiré",
            )

        user = self.repo.get_by_id(payload["sub"])
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable")

        user.mot_de_passe = hash_password(data.nouveau_mot_de_passe)
        reset_token_record.used = True
        reset_token_record.used_at = datetime.utcnow()
        self.db.commit()

        return {"message": "Mot de passe réinitialisé avec succès"}

    # ── Delete account ─────────────────────────────────────────────────────────

    def delete_account(self, user_id: str, data: DeleteAccountRequest) -> dict:
        user = self.repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable")

        if not verify_password(data.mot_de_passe, user.mot_de_passe):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Mot de passe incorrect",
            )

        email = user.email
        self.db.delete(user)
        self.db.commit()
        logger.warning(f"🗑️ Account deleted: {email}")

        return {"message": "Compte supprimé avec succès"}