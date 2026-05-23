"""
Routes Document — NavinMed API
Upload de documents médicaux + OCR.
"""

from datetime import datetime, timezone
from typing import List, Optional
from urllib.parse import unquote, urlparse
from uuid import UUID
import io
import os
import re

import pytesseract
import requests
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.v1.auth import require_role
from app.core.config import settings
from app.core.database import get_db
from app.core.permissions import ensure_patient_access
from app.core.supabase import upload_document as supabase_upload_document
from app.models.document import Document
from app.schemas.document import DocumentResponse


if settings.TESSERACT_CMD or settings.TESSERACT_PATH:
    pytesseract.pytesseract.tesseract_cmd = (
        settings.TESSERACT_CMD or settings.TESSERACT_PATH
    )


router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Uploader un document médical",
)
async def upload_document(
    patient_id: UUID = Form(...),
    nom: str = Form(...),
    type_document: str = Form(...),
    consultation_id: Optional[UUID] = Form(None),
    fichier: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_patient_access(current_user, patient_id, db)

    contenu_bytes = await fichier.read()

    if not contenu_bytes:
        raise HTTPException(status_code=400, detail="Fichier vide.")

    filename = fichier.filename or "fichier"
    safe_filename = _clean_filename(filename)
    extension = os.path.splitext(filename)[1].lower()

    try:
        fichier_url = supabase_upload_document(
            contenu_bytes,
            safe_filename,
            fichier.content_type or "application/octet-stream",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Upload Supabase échoué: {exc}",
        )

    contenu_texte, final_type = _extract_text_from_bytes(
        contenu_bytes=contenu_bytes,
        filename=filename,
        content_type=fichier.content_type or "",
        fallback_type=type_document,
    )

    contenu_texte = _clean_ocr_text(contenu_texte)

    document = Document(
        patient_id=patient_id,
        consultation_id=consultation_id,
        nom=nom,
        type=final_type,
        contenu=contenu_texte,
        fichier_url=fichier_url,
        date_ajout=datetime.now(timezone.utc),
    )

    db.add(document)
    db.commit()
    db.refresh(document)

    return document


@router.get(
    "/patient/{patient_id}",
    response_model=List[DocumentResponse],
    summary="Lister les documents d'un patient",
)
def get_documents_patient(
    patient_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_patient_access(current_user, patient_id, db)

    return (
        db.query(Document)
        .filter(Document.patient_id == patient_id)
        .order_by(Document.date_ajout.desc())
        .all()
    )


@router.get(
    "/{document_id}",
    response_model=DocumentResponse,
    summary="Récupérer un document",
)
def get_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    document = db.query(Document).filter(Document.id == document_id).first()

    if not document:
        raise HTTPException(status_code=404, detail="Document introuvable")

    ensure_patient_access(current_user, document.patient_id, db)

    return document


@router.delete(
    "/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Supprimer un document",
)
def delete_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    document = db.query(Document).filter(Document.id == document_id).first()

    if not document:
        raise HTTPException(status_code=404, detail="Document introuvable")

    ensure_patient_access(current_user, document.patient_id, db)

    db.delete(document)
    db.commit()

    return None


@router.post(
    "/{document_id}/ocr",
    summary="Lancer l'OCR sur un document existant",
)
def lancer_ocr(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    document = db.query(Document).filter(Document.id == document_id).first()

    if not document:
        raise HTTPException(status_code=404, detail="Document introuvable")

    ensure_patient_access(current_user, document.patient_id, db)

    if not document.fichier_url:
        raise HTTPException(
            status_code=400,
            detail="Ce document n'a pas de fichier associé pour lancer l'OCR.",
        )

    contenu_bytes, content_type = _download_supabase_file(document.fichier_url)

    contenu_texte, final_type = _extract_text_from_bytes(
        contenu_bytes=contenu_bytes,
        filename=document.fichier_url,
        content_type=content_type,
        fallback_type=document.type or "DOCUMENT",
    )

    contenu_texte = _clean_ocr_text(contenu_texte)

    if not contenu_texte or contenu_texte == "[Aucun texte extractible]":
        raise HTTPException(
            status_code=500,
            detail="OCR échoué: aucun texte extrait.",
        )

    if contenu_texte.startswith("[Erreur"):
        raise HTTPException(
            status_code=500,
            detail=f"OCR échoué: {contenu_texte}",
        )

    document.contenu = contenu_texte
    document.type = final_type

    db.commit()
    db.refresh(document)

    return {
        "document_id": str(document.id),
        "statut": "OCR terminé",
        "type": document.type,
        "taille_texte": len(document.contenu or ""),
        "apercu": document.contenu[:500] if document.contenu else None,
    }


def _clean_filename(filename: str) -> str:
    name = os.path.basename(filename or "fichier")
    name = re.sub(r"[^\w.\-]", "_", name, flags=re.UNICODE)
    name = name.strip("._-")

    return name or "fichier"


def _clean_ocr_text(text: str) -> str:
    return (text or "").replace("\x00", "").strip() or "[Aucun texte extractible]"


def _extract_text_from_bytes(
    contenu_bytes: bytes,
    filename: str,
    content_type: str,
    fallback_type: str,
) -> tuple[str, str]:
    content_type = (content_type or "").lower()
    extension = _detect_extension(filename, content_type)

    if extension == ".pdf" or "pdf" in content_type:
        return _extraire_texte_pdf(contenu_bytes), "PDF"

    if (
        extension in [".jpg", ".jpeg", ".png", ".bmp", ".tiff", ".webp"]
        or content_type.startswith("image/")
    ):
        return _extraire_texte_image(contenu_bytes), "IMAGE"

    if extension == ".txt" or "text/plain" in content_type:
        return contenu_bytes.decode("utf-8", errors="ignore"), "TEXTE"

    return f"[Fichier non OCR : {filename}]", fallback_type or "DOCUMENT"


def _detect_extension(filename_or_url: str, content_type: str = "") -> str:
    parsed_path = urlparse(filename_or_url or "").path
    extension = os.path.splitext(parsed_path)[1].lower()

    if extension:
        return extension

    content_type = (content_type or "").lower()

    if "pdf" in content_type:
        return ".pdf"

    if "jpeg" in content_type or "jpg" in content_type:
        return ".jpg"

    if "png" in content_type:
        return ".png"

    if "bmp" in content_type:
        return ".bmp"

    if "tiff" in content_type:
        return ".tiff"

    if "webp" in content_type:
        return ".webp"

    if "text/plain" in content_type:
        return ".txt"

    return ""


def _extract_supabase_bucket_and_path(fichier_url: str) -> tuple[str, str]:
    parsed = urlparse(fichier_url)
    path = unquote(parsed.path)

    public_marker = "/storage/v1/object/public/"
    private_marker = "/storage/v1/object/"

    if public_marker in path:
        raw = path.split(public_marker, 1)[1]
    elif private_marker in path:
        raw = path.split(private_marker, 1)[1]
    else:
        raise HTTPException(
            status_code=400,
            detail=f"URL Supabase invalide: {fichier_url}",
        )

    parts = raw.split("/", 1)

    if len(parts) != 2:
        raise HTTPException(
            status_code=400,
            detail=f"Impossible d'extraire bucket/path depuis l'URL: {fichier_url}",
        )

    bucket = parts[0]
    object_path = parts[1]

    return bucket, object_path


def _download_supabase_file(fichier_url: str) -> tuple[bytes, str]:
    bucket, object_path = _extract_supabase_bucket_and_path(fichier_url)

    supabase_url = settings.SUPABASE_URL.rstrip("/")
    supabase_key = settings.SUPABASE_SERVICE_KEY or settings.SUPABASE_KEY

    if not supabase_url:
        raise HTTPException(
            status_code=500,
            detail="SUPABASE_URL manquant dans .env.",
        )

    if not supabase_key:
        raise HTTPException(
            status_code=500,
            detail="SUPABASE_SERVICE_KEY ou SUPABASE_KEY manquant dans .env.",
        )

    download_url = f"{supabase_url}/storage/v1/object/{bucket}/{object_path}"

    try:
        response = requests.get(
            download_url,
            headers={
                "apikey": supabase_key,
                "Authorization": f"Bearer {supabase_key}",
            },
            timeout=60,
        )

        response.raise_for_status()

        return response.content, response.headers.get("content-type", "")

    except requests.RequestException as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Impossible de télécharger le fichier depuis Supabase: {exc}",
        )


def _tesseract_lang() -> Optional[str]:
    try:
        languages = pytesseract.get_languages(config="")

        if "fra" in languages and "eng" in languages:
            return "fra+eng"

        if "fra" in languages:
            return "fra"

        if "eng" in languages:
            return "eng"

        return None

    except Exception:
        return None


def _ocr_pil_image(image) -> str:
    lang = _tesseract_lang()

    if lang:
        return pytesseract.image_to_string(image, lang=lang)

    return pytesseract.image_to_string(image)


def _extraire_texte_pdf(contenu_bytes: bytes) -> str:
    try:
        import fitz
        from PIL import Image

        pdf = fitz.open(stream=contenu_bytes, filetype="pdf")

        texte_pages = []

        for page in pdf:
            page_text = page.get_text("text").strip()

            if page_text:
                texte_pages.append(page_text)

        texte_normal = "\n\n".join(texte_pages).strip()

        if len(texte_normal) >= 40:
            pdf.close()
            return texte_normal

        ocr_pages = []

        for page_index, page in enumerate(pdf):
            pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
            image = Image.open(io.BytesIO(pix.tobytes("png")))
            page_text = _ocr_pil_image(image).strip()

            if page_text:
                ocr_pages.append(f"--- Page {page_index + 1} ---\n{page_text}")

        pdf.close()

        texte_ocr = "\n\n".join(ocr_pages).strip()

        return texte_ocr or "[PDF sans texte extractible]"

    except ImportError:
        return "[Erreur extraction PDF : PyMuPDF ou Pillow non installé]"

    except Exception as exc:
        return f"[Erreur extraction PDF : {exc}]"


def _extraire_texte_image(contenu_bytes: bytes) -> str:
    try:
        from PIL import Image

        image = Image.open(io.BytesIO(contenu_bytes))

        if image.mode not in ("RGB", "L"):
            image = image.convert("RGB")

        texte = _ocr_pil_image(image)

        return texte.strip() or "[Image sans texte détecté]"

    except ImportError:
        return "[Erreur OCR image : Pillow non installé]"

    except Exception as exc:
        return f"[Erreur OCR image : {exc}]"