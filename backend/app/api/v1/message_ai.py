from fastapi import APIRouter, Depends, HTTPException, status, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID
from datetime import datetime, timezone

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.core.permissions import ensure_docteur_access, ensure_patient_access
from app.models.message_ai import MessageAI
from app.models.assistant_ai import AssistantAI
from app.models.ordonnance import Ordonnance
from app.models.rapport_medical import RapportMedical
from app.schemas.message_ai import MessageAICreate, MessageAIResponse, HistoriqueAIResponse, GenerateReportRequest
from app.core.security import decode_token
from app.services.ai_service import generate_ai_response
router = APIRouter(prefix="/medecins", tags=["Messagerie IA"])


# ── WebSocket temps réel ────────────────────────────────────────────────────
@router.websocket("/{docteur_id}/messagerie-ai/ws")
async def websocket_chat_ai(
    websocket: WebSocket,
    docteur_id: UUID,
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        await websocket.close(code=1008)
        return
    current_user = {"user_id": payload.get("sub"), "role": payload.get("role")}
    try:
        ensure_docteur_access(current_user, docteur_id, db)
    except HTTPException:
        await websocket.close(code=1008)
        return

    await websocket.accept()
    try:
        while True:
            # Reçoit le message du docteur
            texte = await websocket.receive_text()

            try:
                reponse_ia = await generate_ai_response(
                    user_prompt=texte,
                    system_prompt="""
    Tu es NavinMed-AI, un assistant médical professionnel pour médecins.

    Objectif:
    - Répondre aux questions médicales du médecin.
    - Aider à structurer le raisonnement clinique.
    - Proposer des points de vigilance.
    - Ne jamais remplacer le jugement clinique.

    Règles:
    - Réponds en français.
    - Ne donne pas de diagnostic définitif.
    - Si les informations sont insuffisantes, dis-le clairement.
    - Structure la réponse avec des titres courts.
    """.strip(),
                    language="fr",
                    max_tokens=1200,
                    temperature=0.2,
                )
            except Exception as exc:
                reponse_ia = f"Erreur IA: {str(exc)}"

            await websocket.send_text(reponse_ia)

    except WebSocketDisconnect:
        pass


# ── Envoyer message ─────────────────────────────────────────────────────────
@router.post(
    "/{docteur_id}/messagerie-ai/envoyer",
    response_model=MessageAIResponse,
    status_code=status.HTTP_201_CREATED,
)
async def envoyer_message_ai(
    docteur_id: UUID,
    data: MessageAICreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_docteur_access(current_user, docteur_id, db)

    if data.patient_id:
        ensure_patient_access(current_user, data.patient_id, db)

    agent = db.query(AssistantAI).first()

    if not agent:
        agent = AssistantAI(
            nom="NavinMed-AI",
            description="Assistant médical IA par défaut",
            version="1.0",
        )
        db.add(agent)
        db.commit()
        db.refresh(agent)

    system_prompt = """
Tu es NavinMed-AI, un assistant médical professionnel intégré à NavinMed.

Rôle:
- Aider le médecin dans son raisonnement clinique.
- Répondre clairement aux questions médicales.
- Proposer des résumés, recommandations générales et points de vigilance.
- Aider à rédiger des rapports, mais sans inventer de données.

Règles strictes:
1. Réponds toujours en français.
2. Ne donne jamais de diagnostic définitif.
3. Ne remplace jamais le jugement clinique du médecin.
4. N'invente jamais de résultats biologiques, traitements, allergies ou antécédents absents du message.
5. Si les informations sont insuffisantes, demande les informations manquantes.
6. Structure ta réponse avec des titres courts et des puces si utile.
""".strip()

    ai_answer = await generate_ai_response(
        user_prompt=data.content,
        system_prompt=system_prompt,
        language="fr",
        max_tokens=1200,
        temperature=0.2,
    )

    message = MessageAI(
        agent_ai_id=agent.id,
        docteur_id=docteur_id,
        patient_id=data.patient_id,
        sujet=data.sujet,
        content=ai_answer,
        date_envoi=datetime.now(timezone.utc),
    )

    db.add(message)
    db.commit()
    db.refresh(message)

    return message


# ── Historique ──────────────────────────────────────────────────────────────
@router.get("/{docteur_id}/messagerie-ai/historique", response_model=HistoriqueAIResponse)
def get_historique_ai(docteur_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_docteur_access(current_user, docteur_id, db)
    messages = db.query(MessageAI).filter(MessageAI.docteur_id == docteur_id).all()
    return {"messages": messages, "total": len(messages)}


@router.get("/{docteur_id}/messagerie-ai/historique/patient/{patient_id}", response_model=HistoriqueAIResponse)
def get_historique_ai_patient(docteur_id: UUID, patient_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_docteur_access(current_user, docteur_id, db)
    ensure_patient_access(current_user, patient_id, db)
    messages = db.query(MessageAI).filter(
        MessageAI.docteur_id == docteur_id, MessageAI.patient_id == patient_id
    ).all()
    return {"messages": messages, "total": len(messages)}


@router.delete("/{docteur_id}/messagerie-ai/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_message_ai(docteur_id: UUID, message_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_docteur_access(current_user, docteur_id, db)
    message = db.query(MessageAI).filter(MessageAI.id == message_id).first()
    if not message:
        raise HTTPException(status_code=404, detail="Message introuvable")
    db.delete(message)
    db.commit()


# ✅ AJOUTÉ — générer ordonnance depuis conversation IA
@router.post(
    "/{docteur_id}/messagerie-ai/generer-ordonnance",
    status_code=status.HTTP_201_CREATED,
)
async def generer_ordonnance_depuis_chat(
    docteur_id: UUID,
    patient_id: UUID,
    conversation: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_docteur_access(current_user, docteur_id, db)
    ensure_patient_access(current_user, patient_id, db)

    system_prompt = """
Tu es NavinMed-AI, un assistant médical d'aide à la rédaction d'ordonnances.

Ta tâche:
Extraire depuis la conversation une proposition d'ordonnance structurée.

Règles strictes:
- Réponds en français.
- N'invente jamais un médicament, dosage, durée ou fréquence non mentionné.
- Si une information manque, écris "À compléter par le médecin".
- Ajoute une note claire indiquant que l'ordonnance doit être validée par le médecin.
- Ne remplace jamais le jugement clinique.

Structure:
1. Médicaments proposés
2. Posologie
3. Durée
4. Conseils au patient
5. Précautions / contre-indications mentionnées
6. Informations à compléter
7. Validation médicale requise
""".strip()

    contenu_ordonnance = await generate_ai_response(
        user_prompt=f"Conversation médicale à transformer en ordonnance:\n\n{conversation}",
        system_prompt=system_prompt,
        language="fr",
        max_tokens=1400,
        temperature=0.2,
    )

    ordonnance = Ordonnance(
        patient_id=patient_id,
        docteur_id=docteur_id,
        medicament="À compléter par le médecin",
        dosage="À compléter par le médecin",
        duree=0,
    )

    db.add(ordonnance)
    db.commit()
    db.refresh(ordonnance)

    return {
        "message": "Ordonnance générée",
        "ordonnance_id": str(ordonnance.id),
        "contenu": contenu_ordonnance,
    }


# ✅ AJOUTÉ — générer rapport depuis conversation IA
@router.post(
    "/{docteur_id}/messagerie-ai/generer-rapport",
    status_code=status.HTTP_201_CREATED,
)
async def generer_rapport_depuis_chat(
    docteur_id: UUID,
    body: GenerateReportRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_docteur_access(current_user, docteur_id, db)
    ensure_patient_access(current_user, body.patient_id, db)

    system_prompt = """
Tu es NavinMed-AI, un assistant médical spécialisé dans la rédaction de rapports médicaux.

Ta tâche:
Transformer la demande du médecin et les informations disponibles en rapport médical structuré.

Contraintes:
- Réponds en français.
- N'invente aucune donnée absente.
- Si une information est manquante, écris "Non renseigné".
- Le rapport doit être clair, professionnel et prêt à être relu par le médecin.
- Le médecin doit toujours valider le rapport avant utilisation.

Structure obligatoire:
1. Motif du rapport
2. Contexte clinique
3. Symptômes rapportés
4. Antécédents pertinents
5. Examen clinique / observations
6. Analyse médicale
7. Conclusion
8. Recommandations
9. Note de validation médicale
""".strip()

    contenu_rapport = await generate_ai_response(
        user_prompt=f"Demande médicale à transformer en rapport:\n\n{body.conversation}",
        system_prompt=system_prompt,
        language="fr",
        max_tokens=1800,
        temperature=0.2,
    )

    rapport = RapportMedical(
        patient_id=body.patient_id,
        contenu=contenu_rapport,
        date_creation=datetime.now(timezone.utc),
    )

    db.add(rapport)
    db.commit()
    db.refresh(rapport)

    return {
        "message": "Rapport généré",
        "rapport_id": str(rapport.id),
        "patient_id": str(body.patient_id),
        "contenu": contenu_rapport,
    }