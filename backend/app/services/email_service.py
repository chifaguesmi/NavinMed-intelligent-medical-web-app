"""
services/email_service.py
"""

import logging
from pathlib import Path

from fastapi_mail import FastMail, MessageSchema, ConnectionConfig, MessageType
from app.core.config import settings

logger = logging.getLogger(__name__)

_mail_config = ConnectionConfig(
    MAIL_USERNAME=settings.MAIL_USERNAME,
    MAIL_PASSWORD=settings.MAIL_PASSWORD,
    MAIL_FROM=settings.MAIL_FROM,
    MAIL_PORT=settings.MAIL_PORT,
    MAIL_SERVER=settings.MAIL_SERVER,
    MAIL_FROM_NAME=settings.MAIL_FROM_NAME,
    MAIL_STARTTLS=True,
    MAIL_SSL_TLS=False,
    USE_CREDENTIALS=True,
    VALIDATE_CERTS=True,
    TEMPLATE_FOLDER=Path(__file__).resolve().parent.parent / "templates",
)

_mailer = FastMail(_mail_config)


# ── 1. Vérification d'email ────────────────────────────────────────────────────
async def send_verification_email(
    email: str,
    prenom: str,
    verification_token: str,
) -> None:
    """
    Envoyé immédiatement à l'inscription pour vérifier que l'adresse
    email existe et appartient bien au médecin.
    """
    verification_link = f"{settings.FRONTEND_URL}/verify-email?token={verification_token}"
    message = MessageSchema(
        subject="NavinMed — Vérifiez votre adresse email",
        recipients=[email],
        template_body={"prenom": prenom, "verification_link": verification_link},
        subtype=MessageType.html,
    )
    try:
        await _mailer.send_message(message, template_name="verify_email.html")
        logger.info("Email de vérification envoyé à %s", email)
    except Exception:
        logger.exception("Échec envoi vérification à %s", email)
        raise


# ── 2. Réinitialisation mot de passe ──────────────────────────────────────────
async def send_reset_password_email(
    email: str,
    prenom: str,
    reset_token: str,
) -> None:
    reset_link = f"{settings.FRONTEND_URL}/reset-password?token={reset_token}"
    message = MessageSchema(
        subject="NavinMed — Réinitialisation de votre mot de passe",
        recipients=[email],
        template_body={"prenom": prenom, "reset_link": reset_link},
        subtype=MessageType.html,
    )
    try:
        await _mailer.send_message(message, template_name="reset_password.html")
        logger.info("Email de reset envoyé à %s", email)
    except Exception:
        logger.exception("Échec envoi reset à %s", email)
        raise


# ── 3. Compte suspendu (en attente de vérification admin) ─────────────────────
async def send_compte_suspendu_email(
    email: str,
    prenom: str,
    nom: str,
) -> None:
    """
    Envoyé au médecin juste après son inscription pour l'informer
    que son compte est en attente de vérification par l'admin (48h).
    """
    message = MessageSchema(
        subject="NavinMed — Votre compte est en cours de vérification",
        recipients=[email],
        template_body={"prenom": prenom, "nom": nom},
        subtype=MessageType.html,
    )
    try:
        await _mailer.send_message(message, template_name="compte_suspendu.html")
        logger.info("Email compte suspendu envoyé à %s", email)
    except Exception:
        logger.exception("Échec envoi compte suspendu à %s", email)
        raise


# ── 4. Compte accepté ─────────────────────────────────────────────────────────
async def send_compte_accepte_email(
    email: str,
    prenom: str,
    nom: str,
) -> None:
    """
    Envoyé au médecin quand l'admin accepte son compte.
    Il peut maintenant se connecter.
    """
    login_link = f"{settings.FRONTEND_URL}/sign-in"
    message = MessageSchema(
        subject="NavinMed — Votre compte a été approuvé ✅",
        recipients=[email],
        template_body={"prenom": prenom, "nom": nom, "login_link": login_link},
        subtype=MessageType.html,
    )
    try:
        await _mailer.send_message(message, template_name="compte_accepte.html")
        logger.info("Email compte accepté envoyé à %s", email)
    except Exception:
        logger.exception("Échec envoi compte accepté à %s", email)
        raise


# ── 5. Compte rejeté ──────────────────────────────────────────────────────────
async def send_compte_rejete_email(
    email: str,
    prenom: str,
    nom: str,
) -> None:
    """
    Envoyé au médecin quand l'admin rejette et supprime son compte.
    """
    message = MessageSchema(
        subject="NavinMed — Votre demande d'inscription n'a pas été approuvée",
        recipients=[email],
        template_body={"prenom": prenom, "nom": nom},
        subtype=MessageType.html,
    )
    try:
        await _mailer.send_message(message, template_name="compte_rejete.html")
        logger.info("Email compte rejeté envoyé à %s", email)
    except Exception:
        logger.exception("Échec envoi compte rejeté à %s", email)
        raise


 # ── 6. Assistant accepté — email à l'assistante ───────────────────────────────
async def send_assistant_accepte_email(
    email: str,
    prenom: str,
    nom: str,
    mot_de_passe: str,
    nom_docteur: str,
) -> None:
    login_link = f"{settings.FRONTEND_URL}/sign-in"
    message = MessageSchema(
        subject="NavinMed — Bienvenue dans l'équipe NavinMed ✅",
        recipients=[email],
        template_body={
            "prenom": prenom,
            "nom": nom,
            "email": email,
            "mot_de_passe": mot_de_passe,
            "nom_docteur": nom_docteur,
            "login_link": login_link,
        },
        subtype=MessageType.html,
    )
    try:
        await _mailer.send_message(message, template_name="assistant_accepte.html")
        logger.info("Email acceptation assistant envoyé à %s", email)
    except Exception:
        logger.exception("Échec envoi acceptation assistant à %s", email)
        raise


# ── 7. Assistant accepté — email au médecin ───────────────────────────────────
async def send_docteur_assistant_info_email(
    email_docteur: str,
    prenom_docteur: str,
    nom_docteur: str,
    prenom_assistant: str,
    nom_assistant: str,
    email_assistant: str,
    mot_de_passe: str,
) -> None:
    message = MessageSchema(
        subject="NavinMed — Accès générés pour votre assistante",
        recipients=[email_docteur],
        template_body={
            "prenom_docteur": prenom_docteur,
            "nom_docteur": nom_docteur,
            "prenom_assistant": prenom_assistant,
            "nom_assistant": nom_assistant,
            "email_assistant": email_assistant,
            "mot_de_passe": mot_de_passe,
        },
        subtype=MessageType.html,
    )
    try:
        await _mailer.send_message(message, template_name="docteur_assistant_info.html")
        logger.info("Email info assistant envoyé au médecin %s", email_docteur)
    except Exception:
        logger.exception("Échec envoi info assistant au médecin %s", email_docteur)
        raise


# ── 8. Assistant en attente ───────────────────────────────────────────────────
async def send_assistant_en_attente_email(
    email: str,
    prenom: str,
    nom: str,
    nom_docteur: str,
) -> None:
    message = MessageSchema(
        subject="NavinMed — Votre demande est en attente de validation",
        recipients=[email],
        template_body={
            "prenom": prenom,
            "nom": nom,
            "nom_docteur": nom_docteur,
        },
        subtype=MessageType.html,
    )
    try:
        await _mailer.send_message(message, template_name="assistant_en_attente.html")
        logger.info("Email en attente assistant envoyé à %s", email)
    except Exception:
        logger.exception("Échec envoi en attente assistant à %s", email)
        raise


# ── 9. Assistant refusé ───────────────────────────────────────────────────────
async def send_assistant_refuse_email(
    email: str,
    prenom: str,
    nom: str,
    nom_docteur: str,
) -> None:
    message = MessageSchema(
        subject="NavinMed — Votre demande n'a pas été acceptée",
        recipients=[email],
        template_body={
            "prenom": prenom,
            "nom": nom,
            "nom_docteur": nom_docteur,
        },
        subtype=MessageType.html,
    )
    try:
        await _mailer.send_message(message, template_name="assistant_refuse.html")
        logger.info("Email refus assistant envoyé à %s", email)
    except Exception:
        logger.exception("Échec envoi refus assistant à %s", email)
        raise

# ── 10. Confirmation rendez-vous patient ──────────────────────────────────────

# ── 10. Confirmation rendez-vous patient ──────────────────────────────────────

async def send_rdv_confirmation_email_async(
    email: str,
    nom_patient: str,
    nom_docteur: str,
    date_heure: str,
    confirmation_url: str,
    telephone_assistante: str,
) -> None:
    """
    Envoyé au patient quand son rendez-vous est confirmé.
    Le lien permet uniquement de consulter/imprimer la confirmation.
    L'annulation se fait par appel à l'assistante.
    """
    message = MessageSchema(
        subject="NavinMed — Confirmation de votre rendez-vous",
        recipients=[email],
        template_body={
            "nom_patient": nom_patient,
            "nom_docteur": nom_docteur,
            "date_heure": date_heure,
            "confirmation_url": confirmation_url,
            "telephone_assistante": telephone_assistante,
        },
        subtype=MessageType.html,
    )

    try:
        await _mailer.send_message(message, template_name="rdv_confirmation.html")
        logger.info("Email confirmation RDV envoyé à %s", email)
    except Exception:
        logger.exception("Échec envoi confirmation RDV à %s", email)
        raise


def send_rdv_confirmation_email(
    email: str,
    nom_patient: str,
    nom_docteur: str,
    date_heure: str,
    confirmation_url: str,
    telephone_assistante: str,
) -> None:
    """
    Wrapper synchrone utilisé par RDVService.update_statut().
    """
    import asyncio

    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        asyncio.run(
            send_rdv_confirmation_email_async(
                email=email,
                nom_patient=nom_patient,
                nom_docteur=nom_docteur,
                date_heure=date_heure,
                confirmation_url=confirmation_url,
                telephone_assistante=telephone_assistante,
            )
        )
    else:
        loop.create_task(
            send_rdv_confirmation_email_async(
                email=email,
                nom_patient=nom_patient,
                nom_docteur=nom_docteur,
                date_heure=date_heure,
                confirmation_url=confirmation_url,
                telephone_assistante=telephone_assistante,
            )
        )
