"""
schemas/auth.py
---------------
Tous les contrats de données du module auth.
"""

from typing import Literal, Optional, Union
from uuid import UUID
from pydantic import BaseModel, EmailStr, field_validator


# ── Inscription ────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    nom: str
    prenom: str
    email: EmailStr
    mot_de_passe: Optional[str] = None 
    role: Literal["DOCTEUR", "ASSISTANT"]

    specialite: Optional[str] = None
    rpps: Optional[str] = None
    hopital: Optional[str] = None
    addresse: Optional[str] = None
    telephone: Optional[str] = None
    ordre: Optional[str] = None
    experience: Optional[int] = None
    description: Optional[str] = None
    doctor_related_id: Optional[UUID] = None

    @field_validator("mot_de_passe")
    @classmethod
    def validate_password(cls, v: str | None) -> str | None:
        if v is None:
            return v
        if len(v) < 8:
            raise ValueError("Le mot de passe doit contenir au moins 8 caractères")
        return v

    @field_validator("nom", "prenom")
    @classmethod
    def not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Ce champ ne peut pas être vide")
        return v.strip()


class RegisterResponse(BaseModel):
    user_id: str
    nom: str
    prenom: str
    email: str
    role: str
    message: str = "Compte créé avec succès"


# ── Connexion ──────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    role: str


# ── Refresh ────────────────────────────────────────────────────────────────────

class RefreshRequest(BaseModel):
    refresh_token: str


# ── Profil utilisateur ─────────────────────────────────────────────────────────

class UserInfo(BaseModel):
    user_id: Union[int, str]
    nom: str
    prenom: str
    email: str
    role: str
    specialite: Optional[str] = None
    hopital: Optional[str] = None
    addresse: Optional[str] = None
    telephone: Optional[str] = None
    description: Optional[str] = None
    experience: Optional[int] = None
    rpps: Optional[str] = None
    ordre: Optional[str] = None
    doctor_related_id: Optional[str] = None
    statut: Optional[str] = None
    avatar_url: Optional[str] = None
    model_config = {"from_attributes": True}


# ── Mise à jour profil ─────────────────────────────────────────────────────────

class UpdateProfileRequest(BaseModel):
    nom: Optional[str] = None
    prenom: Optional[str] = None
    email: Optional[EmailStr] = None
    specialite: Optional[str] = None
    hopital: Optional[str] = None
    addresse: Optional[str] = None
    telephone: Optional[str] = None
    description: Optional[str] = None
    experience: Optional[int] = None

    @field_validator("nom", "prenom", mode="before")
    @classmethod
    def not_empty(cls, v):
        if v is not None and not str(v).strip():
            raise ValueError("Ce champ ne peut pas être vide")
        return v.strip() if v else v


class UpdateProfileResponse(BaseModel):
    user_id: str
    nom: str
    prenom: str
    email: str
    role: str
    message: str = "Profil mis à jour avec succès"


# ── Changement de mot de passe ─────────────────────────────────────────────────

class ChangePasswordRequest(BaseModel):
    ancien_mot_de_passe: str
    nouveau_mot_de_passe: str
    confirmation: str

    @field_validator("nouveau_mot_de_passe")
    @classmethod
    def validate_new_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Le nouveau mot de passe doit contenir au moins 8 caractères")
        return v

    @field_validator("confirmation")
    @classmethod
    def passwords_match(cls, v: str, info) -> str:
        if "nouveau_mot_de_passe" in info.data and v != info.data["nouveau_mot_de_passe"]:
            raise ValueError("Les mots de passe ne correspondent pas")
        return v


# ── Mot de passe oublié ────────────────────────────────────────────────────────

class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordResponse(BaseModel):
    message: str = "Si cet email existe, un lien de réinitialisation a été envoyé"
    reset_token: str | None = None  # Présent uniquement en mode DEBUG


# ── Réinitialisation mot de passe ──────────────────────────────────────────────

class ResetPasswordRequest(BaseModel):
    token: str
    nouveau_mot_de_passe: str
    confirmation: str

    @field_validator("nouveau_mot_de_passe")
    @classmethod
    def validate_password(cls, v: str | None) -> str | None:
        if v is None:
            return v
        if len(v) < 8:
            raise ValueError("Le mot de passe doit contenir au moins 8 caractères")
        return v

    @field_validator("confirmation")
    @classmethod
    def passwords_match(cls, v: str, info) -> str:
        if "nouveau_mot_de_passe" in info.data and v != info.data["nouveau_mot_de_passe"]:
            raise ValueError("Les mots de passe ne correspondent pas")
        return v


class ResetPasswordResponse(BaseModel):
    message: str = "Mot de passe réinitialisé avec succès"


# ── Suppression de compte ──────────────────────────────────────────────────────

class DeleteAccountRequest(BaseModel):
    mot_de_passe: str


class DeleteAccountResponse(BaseModel):
    message: str = "Compte supprimé avec succès"