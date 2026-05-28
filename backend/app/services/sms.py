import logging
import re

from app.core.config import settings

logger = logging.getLogger(__name__)


def normalize_phone_number(phone_number: str | None) -> str | None:
    """
    Normalize phone numbers before sending SMS.

    Expected final format: E.164, for example:
    +216xxxxxxxx
    +33xxxxxxxxx
    +1xxxxxxxxxx
    """
    if not phone_number:
        return None

    cleaned = str(phone_number).strip().replace(" ", "").replace("-", "")

    # Already E.164
    if cleaned.startswith("+"):
        return cleaned

    # Tunisia fallback: local 8-digit number -> +216xxxxxxxx
    if re.fullmatch(r"\d{8}", cleaned):
        return f"+216{cleaned}"

    # International number without +, for example 216xxxxxxxx
    if re.fullmatch(r"\d{10,15}", cleaned):
        return f"+{cleaned}"

    return cleaned


def send_sms(to_number: str, message: str) -> dict:
    """
    Low-level SMS sender.

    If SMS_ENABLED=false or SMS_PROVIDER=mock, it only logs the SMS
    and returns success. This prevents the app from crashing without Twilio.
    """
    sms_enabled = str(getattr(settings, "SMS_ENABLED", "false")).lower() == "true"
    sms_provider = str(getattr(settings, "SMS_PROVIDER", "mock")).lower()

    normalized_to = normalize_phone_number(to_number)

    if not normalized_to:
        return {
            "ok": False,
            "mock": sms_provider == "mock",
            "error": "Recipient phone number is missing",
        }

    if not sms_enabled or sms_provider == "mock":
        logger.info("[SMS MOCK] To: %s | Message: %s", normalized_to, message)
        return {
            "ok": True,
            "mock": True,
            "to": normalized_to,
            "message": message,
        }

    account_sid = getattr(settings, "TWILIO_ACCOUNT_SID", None)
    auth_token = getattr(settings, "TWILIO_AUTH_TOKEN", None)
    from_number = getattr(settings, "TWILIO_PHONE_NUMBER", None)

    if not account_sid or not auth_token or not from_number:
        logger.warning("Twilio is enabled but credentials are missing.")
        return {
            "ok": False,
            "mock": False,
            "error": "Twilio credentials missing",
        }

    try:
        from twilio.rest import Client

        client = Client(account_sid, auth_token)

        sent = client.messages.create(
            body=message,
            from_=from_number,
            to=normalized_to,
        )

        logger.info("Twilio SMS sent to %s with SID %s", normalized_to, sent.sid)

        return {
            "ok": True,
            "mock": False,
            "sid": sent.sid,
            "status": sent.status,
            "to": normalized_to,
        }

    except Exception as exc:
        logger.exception("Twilio SMS failed")
        return {
            "ok": False,
            "mock": False,
            "error": str(exc),
            "to": normalized_to,
        }


def send_sms_confirmation(
    telephone: str,
    nom_patient: str,
    nom_docteur: str,
    date_heure: str,
    confirmation_url: str,
    telephone_contact: str,
    contact_label: str,
) -> dict:
    """
    SMS envoyé lors de la confirmation du rendez-vous.
    """

    message = (
        f"Bonjour {nom_patient}, votre rendez-vous avec {nom_docteur} "
        f"est confirmé pour le {date_heure}.\n\n"
        f"Pour annuler ou modifier votre rendez-vous, veuillez contacter "
        f"{contact_label} au {telephone_contact}.\n\n"
        f"NavinMed"
    )

    return send_sms(to_number=telephone, message=message)

def send_sms_cancellation(
    telephone: str,
    nom_patient: str,
    nom_docteur: str,
    date_heure: str,
    telephone_contact: str,
    contact_label: str,
) -> dict:
    """SMS d'annulation du rendez-vous"""
    message = (
        f"Bonjour {nom_patient}, votre rendez-vous avec {nom_docteur} "
        f"du {date_heure} a été annulé.\n\n"
        f"Pour prendre un nouveau rendez-vous, veuillez contacter "
        f"{contact_label} au {telephone_contact}.\n\n"
        f"NavinMed"
    )
    return send_sms(to_number=telephone, message=message)
