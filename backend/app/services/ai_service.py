from typing import Optional

import httpx
from fastapi import HTTPException

from app.core.config import settings


OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"


def _get_openrouter_key() -> str:
    api_key = settings.OPENROUTER_API_KEY

    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="OPENROUTER_API_KEY manquant dans backend/.env",
        )

    return api_key


def _language_instruction(language: str = "fr") -> str:
    language = (language or "fr").lower()

    if language == "en":
        return "Always answer in English."

    if language == "ar":
        return "أجب دائماً باللغة العربية."

    return "Réponds toujours en français."


async def generate_ai_response(
    user_prompt: str,
    system_prompt: Optional[str] = None,
    language: str = "fr",
    max_tokens: int = 1000,
    temperature: float = 0.2,
) -> str:
    if not user_prompt or not user_prompt.strip():
        raise HTTPException(status_code=400, detail="Le prompt est vide.")

    api_key = _get_openrouter_key()

    final_system_prompt = system_prompt or f"""
Tu es NavinMed-AI, un assistant médical professionnel intégré à NavinMed.

Règles:
1. {_language_instruction(language)}
2. Tu aides les médecins avec des explications médicales, résumés, recommandations générales et aide à la rédaction.
3. Tu ne remplaces jamais le jugement clinique du médecin.
4. Tu ne dois pas inventer de diagnostic, dosage, analyse biologique ou résultat absent du contexte.
5. Si une information médicale dépend des recommandations locales ou du dossier patient, précise qu'une validation clinique est nécessaire.
6. Réponds de manière claire, structurée et concise.
""".strip()

    payload = {
        "model": "openai/gpt-4o-mini",
        "messages": [
            {"role": "system", "content": final_system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": temperature,
        "max_tokens": max_tokens,
    }

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": settings.FRONTEND_URL or "http://localhost:3000",
        "X-Title": settings.APP_NAME or "NavinMed",
        
    }

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                OPENROUTER_URL,
                headers=headers,
                json=payload,
            )

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Timeout pendant l'appel au service IA.",
        )

    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Erreur réseau IA: {str(exc)}",
        )

    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Erreur OpenRouter {response.status_code}: {response.text}",
        )

    data = response.json()

    try:
        answer = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        raise HTTPException(
            status_code=502,
            detail=f"Réponse IA invalide: {data}",
        )

    return answer.strip()