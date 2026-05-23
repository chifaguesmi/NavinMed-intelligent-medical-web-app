import logging
import re
import uuid

import requests

from app.core.config import settings

logger = logging.getLogger("navinmed")


def _supabase_key() -> str:
    # Backend operations should prefer the service key. SUPABASE_KEY is kept
    # for backward compatibility with older .env files.
    return settings.SUPABASE_SERVICE_KEY or settings.SUPABASE_KEY or settings.SUPABASE_ANON_KEY


def _headers(content_type: str | None = None) -> dict:
    key = _supabase_key()
    h = {"Authorization": f"Bearer {key}", "apikey": key}
    if content_type:
        h["Content-Type"] = content_type
    return h


def _raise_for_storage_error(response: requests.Response, action: str) -> None:
    if response.status_code not in (200, 201):
        logger.error("Supabase %s failed: %s %s", action, response.status_code, response.text)
        raise RuntimeError(f"Supabase {action} failed: {response.status_code}")


# ── Messages bucket ────────────────────────────────────────────────────────────

def upload_fichier(file_content: bytes, filename: str, content_type: str) -> str:
    url = f"{settings.SUPABASE_URL}/storage/v1/object/messages/{filename}"
    response = requests.put(url, data=file_content, headers=_headers(content_type))
    _raise_for_storage_error(response, "message upload")
    return f"{settings.SUPABASE_URL}/storage/v1/object/public/messages/{filename}"


def delete_fichier(filename: str):
    url = f"{settings.SUPABASE_URL}/storage/v1/object/messages/{filename}"
    response = requests.delete(url, headers=_headers())
    _raise_for_storage_error(response, "message delete")


# ── Photos de profil bucket ────────────────────────────────────────────────────

def upload_photo_profil(file_content: bytes, filename: str, content_type: str) -> str:
    url = f"{settings.SUPABASE_URL}/storage/v1/object/avatars/{filename}"
    response = requests.put(url, data=file_content, headers=_headers(content_type))
    _raise_for_storage_error(response, "avatar upload")
    return f"{settings.SUPABASE_URL}/storage/v1/object/public/avatars/{filename}"


def delete_photo_profil(filename: str):
    url = f"{settings.SUPABASE_URL}/storage/v1/object/avatars/{filename}"
    response = requests.delete(url, headers=_headers())
    _raise_for_storage_error(response, "avatar delete")


# ── Documents bucket ────────────────────────────────────────────────────────────

def upload_document(file_content: bytes, filename: str, content_type: str) -> str:
    """Upload a medical document to the configured medical documents bucket."""
    safe_filename = re.sub(r"[^\w.\-]", "_", filename)
    unique_filename = f"{uuid.uuid4()}_{safe_filename}"
    bucket = settings.SUPABASE_BUCKET or "medical-documents"
    url = f"{settings.SUPABASE_URL}/storage/v1/object/{bucket}/{unique_filename}"
    response = requests.put(url, data=file_content, headers=_headers(content_type))
    _raise_for_storage_error(response, "document upload")
    return f"{settings.SUPABASE_URL}/storage/v1/object/public/{bucket}/{unique_filename}"
