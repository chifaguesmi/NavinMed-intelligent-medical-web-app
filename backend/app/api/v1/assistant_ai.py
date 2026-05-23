from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.models.assistant_ai import AssistantAI
from app.models.message_ai import MessageAI
from app.models.ordonnance import Ordonnance
from app.models.rapport_medical import RapportMedical

router = APIRouter(prefix="/assistant-ai", tags=["Assistant IA"])


@router.get("/", summary="Lister les agents IA")
def get_agents(db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ADMIN"))):
    return db.query(AssistantAI).all()


@router.get("/{agent_id}", summary="Récupérer un agent IA")
def get_agent(agent_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ADMIN"))):
    agent = db.query(AssistantAI).filter(AssistantAI.id == agent_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent IA introuvable")
    return agent


# ✅ AJOUTÉ — créer un agent IA
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_agent(nom: str, description: str = None, version: str = "1.0", db: Session = Depends(get_db), current_user: dict = Depends(require_role("ADMIN"))):
    agent = AssistantAI(nom=nom, description=description, version=version)
    db.add(agent)
    db.commit()
    db.refresh(agent)
    return agent


# ✅ AJOUTÉ — supprimer un agent IA
@router.delete("/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_agent(agent_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("ADMIN"))):
    agent = db.query(AssistantAI).filter(AssistantAI.id == agent_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent IA introuvable")
    db.delete(agent)
    db.commit()