import requests
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.v1.auth import require_role
from app.core.config import settings
from app.core.database import get_db
from app.core.permissions import ensure_patient_access
from app.models.document import Document
from app.services.ai_service import generate_ai_response


router = APIRouter(prefix="/ai", tags=["AI"])


GEMINI_EMBED_URL = (
    "https://generativelanguage.googleapis.com/v1beta"
    "/models/gemini-embedding-001:embedContent"
)


# ─────────────────────────────────────────────────────────────
# Schemas
# ─────────────────────────────────────────────────────────────

class EmbedRequest(BaseModel):
    doc_id: str
    content: str


class ChatRequest(BaseModel):
    query: str
    language: str = "fr"


class RagRequest(BaseModel):
    query: str
    patient_name: str | None = None
    language: str = "fr"


class SummarizeRequest(BaseModel):
    doc_id: str
    language: str = "fr"


class PatientDocumentChatRequest(BaseModel):
    patient_id: UUID
    query: str
    language: str = "fr"
    max_documents: int = Field(default=8, ge=1, le=20)


# ─────────────────────────────────────────────────────────────
# Response cleaning helpers
# ─────────────────────────────────────────────────────────────

def _clean_response(text: str) -> str:
    """
    Nettoie la réponse IA en supprimant les hashtags et formatage indésirable.
    """
    # Enlève les hashtags
    text = text.replace("#", "")
    
    # Nettoie les espaces excessifs
    text = "\n".join(line.rstrip() for line in text.split("\n"))
    
    return text.strip()


# ─────────────────────────────────────────────────────────────
# Config helpers
# ─────────────────────────────────────────────────────────────

def _require_gemini_key() -> str:
    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="GEMINI_API_KEY manquant dans backend/.env",
        )

    return settings.GEMINI_API_KEY


def _require_supabase_config() -> tuple[str, str]:
    supabase_url = settings.SUPABASE_URL.rstrip("/")
    supabase_key = settings.SUPABASE_SERVICE_KEY or settings.SUPABASE_KEY

    if not supabase_url:
        raise HTTPException(
            status_code=500,
            detail="SUPABASE_URL manquant dans backend/.env",
        )

    if not supabase_key:
        raise HTTPException(
            status_code=500,
            detail="SUPABASE_SERVICE_KEY ou SUPABASE_KEY manquant dans backend/.env",
        )

    return supabase_url, supabase_key


def _supabase_headers() -> dict:
    _, supabase_key = _require_supabase_config()

    return {
        "apikey": supabase_key,
        "Authorization": f"Bearer {supabase_key}",
        "Content-Type": "application/json",
    }


def _language_instruction(language: str) -> str:
    language = (language or "fr").lower()

    if language == "en":
        return "Always respond in English."

    if language == "ar":
        return "أجب دائماً باللغة العربية."

    return "Réponds toujours en français."


# ─────────────────────────────────────────────────────────────
# OCR document context helpers
# ─────────────────────────────────────────────────────────────

def _is_usable_document_text(text: str | None) -> bool:
    if not text:
        return False

    cleaned = text.strip()

    if not cleaned:
        return False

    ignored_prefixes = [
        "[Aucun texte extractible]",
        "[Image sans texte détecté]",
        "[PDF sans texte extractible]",
        "[Fichier non OCR",
        "[Fichier :",
        "[Erreur",
    ]

    return not any(cleaned.startswith(prefix) for prefix in ignored_prefixes)


def _build_patient_documents_context(
    documents: list[Document],
    max_chars: int = 12000,
) -> str:
    parts = []

    for index, document in enumerate(documents, start=1):
        contenu = (document.contenu or "").strip()

        if not _is_usable_document_text(contenu):
            continue

        parts.append(
            f"""
--- DOCUMENT {index} ---
Nom: {document.nom}
Type: {document.type}
Date ajout: {document.date_ajout}

Contenu OCR:
{contenu}
""".strip()
        )

    context = "\n\n".join(parts).strip()

    if len(context) > max_chars:
        context = context[:max_chars] + "\n\n[CONTEXTE TRONQUÉ — documents trop longs]"

    return context


# ─────────────────────────────────────────────────────────────
# Vector / embedding helpers
# ─────────────────────────────────────────────────────────────

def _get_gemini_embedding(text: str) -> list[float]:
    api_key = _require_gemini_key()

    if not text or not text.strip():
        raise HTTPException(status_code=400, detail="Texte vide à indexer.")

    response = requests.post(
        GEMINI_EMBED_URL,
        params={"key": api_key},
        json={
            "model": "models/gemini-embedding-001",
            "content": {
                "parts": [{"text": text}]
            },
        },
        timeout=30,
    )

    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini embedding error {response.status_code}: {response.text}",
        )

    try:
        return response.json()["embedding"]["values"]

    except (KeyError, TypeError):
        raise HTTPException(
            status_code=502,
            detail=f"Réponse Gemini invalide: {response.text}",
        )


def _search_documents(query_vector: list[float], match_count: int = 4) -> list[dict]:
    supabase_url, _ = _require_supabase_config()

    response = requests.post(
        f"{supabase_url}/rest/v1/rpc/match_documents",
        headers=_supabase_headers(),
        json={
            "query_embedding": query_vector,
            "match_count": match_count,
        },
        timeout=20,
    )

    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Supabase search error {response.status_code}: {response.text}",
        )

    return response.json()


def _get_indexed_document_content(doc_id: str) -> str:
    supabase_url, _ = _require_supabase_config()

    response = requests.get(
        f"{supabase_url}/rest/v1/document_embeddings",
        headers=_supabase_headers(),
        params={
            "document_id": f"eq.{doc_id}",
            "select": "contenu,content",
        },
        timeout=20,
    )

    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Supabase document fetch error {response.status_code}: {response.text}",
        )

    rows = response.json()

    if not rows:
        raise HTTPException(status_code=404, detail="Document indexé introuvable.")

    return rows[0].get("contenu") or rows[0].get("content") or ""


# ─────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────

@router.post("/chat")
async def chat_with_ai(
    body: ChatRequest,
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    """
    Chatbot médical général sans contexte documentaire.
    Uses OpenRouter through app.services.ai_service.
    """

    answer = await generate_ai_response(
        user_prompt=body.query,
        language=body.language,
        max_tokens=1000,
        temperature=0.2,
    )

    return {"answer": _clean_response(answer)}


@router.post("/patient-chat")
async def patient_document_chat(
    body: PatientDocumentChatRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    """
    Chat IA basé sur les documents OCR d'un patient.
    Version simple sans embeddings/vector DB.
    """

    ensure_patient_access(current_user, body.patient_id, db)

    documents = (
        db.query(Document)
        .filter(Document.patient_id == body.patient_id)
        .order_by(Document.date_ajout.desc())
        .limit(body.max_documents)
        .all()
    )

    if not documents:
        raise HTTPException(
            status_code=404,
            detail="Aucun document trouvé pour ce patient.",
        )

    usable_documents = [
        document
        for document in documents
        if _is_usable_document_text(document.contenu)
    ]

    context = _build_patient_documents_context(usable_documents)

    if not context:
        raise HTTPException(
            status_code=400,
            detail="Les documents du patient ne contiennent pas encore de texte OCR exploitable.",
        )

    system_prompt = """
Tu es NavinMed-AI, un assistant médical professionnel pour médecins.

Tu dois répondre à la question du médecin uniquement à partir des documents OCR fournis.

Règles strictes:
1. Réponds en français.
2. N'invente aucune donnée médicale absente des documents.
3. Si l'information n'est pas dans les documents, dis clairement: "Information non retrouvée dans les documents fournis."
4. Ne donne jamais un diagnostic définitif.
5. Mets en évidence les éléments importants: symptômes, traitements, examens, résultats, alertes.
6. Termine par une note indiquant que le médecin doit valider l'interprétation.
7. N'utilise PAS de hashtags (#). Réponds en paragraphes professionnels.
""".strip()

    user_prompt = f"""
DOCUMENTS OCR DU PATIENT:
{context}

QUESTION DU MÉDECIN:
{body.query}
""".strip()

    answer = await generate_ai_response(
        user_prompt=user_prompt,
        system_prompt=system_prompt,
        language=body.language,
        max_tokens=1600,
        temperature=0.2,
    )

    return {
        "answer": _clean_response(answer),
        "patient_id": str(body.patient_id),
        "documents_found": len(documents),
        "documents_used": len(usable_documents),
    }


@router.post("/embed")
def embed_document(
    body: EmbedRequest,
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    """
    Indexer un document dans la base vectorielle Supabase.
    Requires:
    - GEMINI_API_KEY
    - SUPABASE_URL
    - SUPABASE_SERVICE_KEY
    - table document_embeddings
    """

    vector = _get_gemini_embedding(body.content)
    supabase_url, _ = _require_supabase_config()

    response = requests.post(
        f"{supabase_url}/rest/v1/document_embeddings",
        headers={**_supabase_headers(), "Prefer": "return=minimal"},
        json={
            "document_id": body.doc_id,
            "contenu": body.content,
            "embedding": vector,
        },
        timeout=20,
    )

    if response.status_code not in (200, 201):
        raise HTTPException(
            status_code=502,
            detail=f"Supabase insert error {response.status_code}: {response.text}",
        )

    return {
        "status": "indexed",
        "doc_id": body.doc_id,
        "dims": len(vector),
    }


@router.post("/rag")
async def rag_chat(
    body: RagRequest,
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    """
    Chatbot RAG basé sur les documents médicaux indexés.
    Uses Gemini for embeddings and OpenRouter for generation.
    """

    lang_instruction = _language_instruction(body.language)
    patient_context = (
        f"La question concerne le patient: {body.patient_name}."
        if body.patient_name
        else ""
    )

    query_vector = _get_gemini_embedding(body.query)
    results = _search_documents(query_vector, match_count=5)

    if results:
        context_parts = []

        for index, row in enumerate(results, start=1):
            similarity = row.get("similarity")
            similarity_text = (
                f" — pertinence {round(float(similarity) * 100, 1)}%"
                if similarity is not None
                else ""
            )

            content = row.get("contenu") or row.get("content") or ""

            context_parts.append(
                f"[Document {index}{similarity_text}]\n{content}"
            )

        context = "\n\n---\n\n".join(context_parts)

    else:
        context = "Aucun document médical pertinent trouvé dans la base de connaissance."

    system_prompt = f"""
Tu es NavinMed-AI, un assistant médical d'aide à la décision clinique.

{patient_context}

Mission:
- Analyse les documents médicaux fournis.
- Réponds précisément à la question du médecin.
- Aide à comprendre les antécédents, comptes rendus, résultats, prescriptions et notes cliniques.
- Signale les éléments critiques si présents.

Règles strictes:
1. {lang_instruction}
2. Base ta réponse exclusivement sur les documents fournis.
3. Si les documents ne contiennent pas l'information, dis-le clairement.
4. N'invente jamais de valeurs biologiques, diagnostics, traitements ou antécédents.
5. Structure la réponse clairement.
6. Termine par une note indiquant que le médecin doit valider l'interprétation.
7. N'utilise PAS de hashtags (#). Réponds en paragraphes professionnels structurés.

Format conseillé:
- Résumé
- Éléments importants
- Réponse à la question
- Alertes éventuelles
- Note médicale
""".strip()

    user_prompt = f"""
DOCUMENTS MÉDICAUX INDEXÉS:
{context}

QUESTION DU MÉDECIN:
{body.query}
""".strip()

    answer = await generate_ai_response(
        user_prompt=user_prompt,
        system_prompt=system_prompt,
        language=body.language,
        max_tokens=1600,
        temperature=0.2,
    )

    return {
        "answer": _clean_response(answer),
        "sources_count": len(results),
        "patient": body.patient_name or None,
    }


@router.post("/summarize")
async def summarize_document(
    body: SummarizeRequest,
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    """
    Résumé clinique structuré d'un document médical indexé.
    """

    content = _get_indexed_document_content(body.doc_id)

    if not content.strip():
        raise HTTPException(
            status_code=400,
            detail="Le document indexé ne contient pas de texte exploitable.",
        )

    lang_instruction = _language_instruction(body.language)

    system_prompt = f"""
Tu es NavinMed-AI, un assistant d'analyse de documents médicaux.

Tâche:
Générer un résumé clinique structuré du document fourni.

{lang_instruction}

Structure:
1. Type de document
2. Informations clés
3. Résultats ou observations notables
4. Alertes médicales éventuelles
5. Recommandations de suivi

Règles:
- Sois précis et concis.
- N'ajoute aucune information absente du document.
- Mets en évidence les valeurs ou éléments anormaux si le document les mentionne.
- N'utilise PAS de hashtags (#). Réponds en paragraphes professionnels.
""".strip()

    answer = await generate_ai_response(
        user_prompt=f"Document médical à résumer:\n\n{content}",
        system_prompt=system_prompt,
        language=body.language,
        max_tokens=1200,
        temperature=0.2,
    )

    return {
        "summary": _clean_response(answer),
        "doc_id": body.doc_id,
    }


@router.post("/patient-summary")
async def patient_summary(
    body: RagRequest,
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    """
    Résumé complet d'un patient basé sur documents vectorisés.
    This is the vector-based version.
    For direct OCR DB documents, use /ai/patient-chat.
    """

    patient_name = body.patient_name or "le patient"
    lang_instruction = _language_instruction(body.language)

    query_vector = _get_gemini_embedding(
        f"patient medical history summary {patient_name}"
    )

    results = _search_documents(query_vector, match_count=10)

    if not results:
        raise HTTPException(
            status_code=404,
            detail="Aucun document indexé trouvé pour ce patient.",
        )

    context = "\n\n---\n\n".join(
        f"[Document {index}]\n{row.get('contenu') or row.get('content') or ''}"
        for index, row in enumerate(results, start=1)
    )

    system_prompt = f"""
Tu es NavinMed-AI, un assistant de synthèse clinique.

Génère un résumé complet pour: {patient_name}

{lang_instruction}

Structure:
1. Vue d'ensemble du patient
2. Antécédents médicaux
3. Traitements actuels
4. Résultats récents
5. Allergies / contre-indications si mentionnées
6. Alertes critiques éventuelles
7. Suivi recommandé

Règles:
- Utilise uniquement les informations présentes dans les documents.
- Indique clairement les informations manquantes.
- N'invente aucune donnée.
- Utilise un langage médical professionnel.
- N'utilise PAS de hashtags (#). Réponds en paragraphes professionnels structurés.
""".strip()

    answer = await generate_ai_response(
        user_prompt=f"""
DOCUMENTS DU PATIENT:
{context}

DEMANDE:
Génère un résumé clinique complet.
""".strip(),
        system_prompt=system_prompt,
        language=body.language,
        max_tokens=2000,
        temperature=0.2,
    )

    return {
        "summary": _clean_response(answer),
        "patient": patient_name,
        "documents_analyzed": len(results),
    }