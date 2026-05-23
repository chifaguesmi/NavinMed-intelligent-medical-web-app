from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.orm import Session, with_polymorphic
from sqlalchemy import or_
from typing import Dict, List
from uuid import UUID
from pathlib import Path
import uuid
import json
from datetime import datetime, timezone
from sqlalchemy import or_, func
from app.api.v1.auth import require_role
from app.core.database import get_db
from app.core.permissions import ensure_same_user_or_admin
from app.core.security import decode_token
from app.core.supabase import upload_fichier, delete_fichier
from app.models.message import Message
from app.models.utilisateur import Utilisateur
from app.models.docteur import Docteur
from app.models.assistant import Assistant, StatutAssistant
from app.models.docteur import Docteur
from app.schemas.message import MessageResponse, HistoriqueMessageResponse, ConversationsResponse

router = APIRouter(prefix="/messages", tags=["Messages"])

UPLOAD_DIR_ASSISTANTS = Path("uploads/assistants")


# ─────────────────────────────────────────────
def get_photo_url(user_id: str, role: str, db: Session) -> str | None:
    if not user_id or user_id == "None":  # ✅ guard
        return None
    # ✅ Les deux roles ont maintenant photo_url dans Utilisateur
    utilisateur = db.query(Utilisateur).filter(Utilisateur.id == user_id).first()
    if utilisateur and utilisateur.photo_url:
        return utilisateur.photo_url
    # Fallback fichier local pour anciens assistants
    files = list(UPLOAD_DIR_ASSISTANTS.glob(f"assistant_{user_id}_*.*"))
    if files:
        latest = sorted(files, key=lambda f: f.stat().st_mtime, reverse=True)[0]
        return f"/uploads/assistants/{latest.name}"
    return None
# ─────────────────────────────────────────────
# 🔌 WEBSOCKET MANAGER
# ─────────────────────────────────────────────

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, user_id: str, websocket: WebSocket):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)
        await self._broadcast_status(user_id, online=True)

    def disconnect(self, user_id: str, websocket: WebSocket):
        if user_id in self.active_connections:
            self.active_connections[user_id].remove(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]

    async def disconnect_and_notify(self, user_id: str, websocket: WebSocket):
        self.disconnect(user_id, websocket)
        if user_id not in self.active_connections:
            await self._broadcast_status(user_id, online=False)

    async def send_to_user(self, user_id: str, message: dict):
        if user_id in self.active_connections:
            dead_sockets = []
            for websocket in self.active_connections[user_id]:
                try:
                    await websocket.send_text(json.dumps(message, default=str))
                except Exception:
                    dead_sockets.append(websocket)
            for ws in dead_sockets:
                self.active_connections[user_id].remove(ws)

    def is_online(self, user_id: str) -> bool:
        return user_id in self.active_connections and len(self.active_connections[user_id]) > 0

    async def _broadcast_status(self, user_id: str, online: bool):
        status_msg = {"type": "status_change", "user_id": user_id, "online": online}
        for uid, sockets in list(self.active_connections.items()):
            if uid == user_id:
                continue
            for ws in sockets:
                try:
                    await ws.send_text(json.dumps(status_msg))
                except Exception:
                    pass


manager = ConnectionManager()


# ─────────────────────────────────────────────
# 🔌 WEBSOCKET ENDPOINT
# ─────────────────────────────────────────────

@router.websocket("/ws/{user_id}")
async def websocket_endpoint(
    websocket: WebSocket,
    user_id: str,
    db: Session = Depends(get_db)
):
    token = websocket.query_params.get("token")
    payload = decode_token(token) if token else None
    if not payload or str(payload.get("sub")) != str(user_id):
        await websocket.close(code=1008)
        return
    await manager.connect(user_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            payload = json.loads(data)
            recipient_id = payload.get("recipient_id")
            content = payload.get("content", "").strip()

            if not recipient_id or not content:
                await websocket.send_text(json.dumps({"error": "recipient_id et content requis"}))
                continue

            destinataire = db.query(Utilisateur).filter(Utilisateur.id == UUID(recipient_id)).first()
            if not destinataire:
                await websocket.send_text(json.dumps({"error": "Destinataire introuvable"}))
                continue
            if destinataire.role.upper() == "ADMIN":
                await websocket.send_text(json.dumps({"error": "Impossible d'envoyer un message à l'admin"}))
                continue

            message = Message(
                id=uuid.uuid4(),
                sender_id=UUID(user_id),
                recipient_id=UUID(recipient_id),
                content=content,
                timestamp=datetime.now(timezone.utc),
                seen=False,
                edited=False,
                fichier_url=None,
                fichier_nom=None,
            )
            db.add(message)
            db.commit()
            db.refresh(message)

            message_data = {
                "type": "message",
                "id": str(message.id),
                "sender_id": str(message.sender_id),
                "recipient_id": str(message.recipient_id),
                "content": message.content,
                "timestamp": message.timestamp.isoformat(),
                "seen": message.seen,
                "edited": message.edited,
                "fichier_url": None,
                "fichier_nom": None,
            }

            await manager.send_to_user(recipient_id, message_data)
            await websocket.send_text(json.dumps({**message_data, "status": "sent"}))

    except WebSocketDisconnect:
        await manager.disconnect_and_notify(user_id, websocket)
    except Exception as e:
        await manager.disconnect_and_notify(user_id, websocket)
        raise e


# ─────────────────────────────────────────────
# 👥 LISTE TOUS LES CONTACTS DISPONIBLES
# ─────────────────────────────────────────────

def get_excluded_assistant_ids(db: Session) -> set:
    return {
        str(a.id) for a in db.query(Assistant).filter(
            Assistant.statut == StatutAssistant.SUSPENDU
        ).all()
    }


@router.get("/contacts/{user_id}")
def get_contacts(user_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_same_user_or_admin(current_user, user_id)
    excluded_ids = get_excluded_assistant_ids(db)

    current_user = db.query(Utilisateur).filter(Utilisateur.id == user_id).first()
    if not current_user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")

    role = current_user.role.upper()
    allowed_ids = set()

    if role == "DOCTEUR":
        docteurs = db.query(Docteur).filter(Docteur.id != user_id).all()
        allowed_ids.update(str(d.id) for d in docteurs)

        assistants = db.query(Assistant).filter(
            Assistant.doctor_related_id == user_id,
            Assistant.statut == StatutAssistant.ACTIF
        ).all()
        allowed_ids.update(str(a.id) for a in assistants)

    elif role == "ASSISTANT":
        assistant = db.query(Assistant).filter(Assistant.id == user_id).first()
        if assistant and assistant.doctor_related_id:
            allowed_ids.add(str(assistant.doctor_related_id))

            autres_assistants = db.query(Assistant).filter(
                Assistant.doctor_related_id == assistant.doctor_related_id,
                Assistant.id != user_id,
                Assistant.statut == StatutAssistant.ACTIF
            ).all()
            allowed_ids.update(str(a.id) for a in autres_assistants)

    if not allowed_ids:
        return {"contacts": []}

    poly = with_polymorphic(Utilisateur, [Docteur, Assistant])
    users = db.query(poly).filter(
        poly.id.in_([UUID(i) for i in allowed_ids])
    ).order_by(poly.prenom, poly.nom).all()

    return {
        "contacts": [
            {
                "user_id": str(u.id),
                "nom": u.nom,
                "prenom": u.prenom,
                "role": u.role,
                "email": u.email,
                "avatar_url": u.avatar_url,
                "online": manager.is_online(str(u.id)),
                "photo_url": get_photo_url(str(u.id), u.role, db),
            }
            for u in users
            if not (u.role.upper() == "ASSISTANT" and str(u.id) in excluded_ids)
        ]
    }
# ─────────────────────────────────────────────
# 📋 HISTORIQUE DES MESSAGES
# ─────────────────────────────────────────────

@router.get("/historique/{user_id}/{contact_id}", response_model=HistoriqueMessageResponse)
def get_historique(user_id: UUID, contact_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_same_user_or_admin(current_user, user_id)
    messages = db.query(Message).filter(
        or_(
            (Message.sender_id == user_id) & (Message.recipient_id == contact_id),
            (Message.sender_id == contact_id) & (Message.recipient_id == user_id)
        )
    ).order_by(Message.timestamp.asc()).all()
    return {"messages": messages, "total": len(messages)}


# ─────────────────────────────────────────────
# ✅ MARQUER MESSAGES COMME LUS
# ─────────────────────────────────────────────

@router.patch("/seen/{user_id}/{contact_id}")
def mark_as_seen(user_id: UUID, contact_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_same_user_or_admin(current_user, user_id)
    db.query(Message).filter(
        Message.recipient_id == user_id,
        Message.sender_id == contact_id,
        Message.seen == False
    ).update({"seen": True})
    db.commit()
    return {"status": "messages marqués comme lus"}


# ─────────────────────────────────────────────
# 👥 UTILISATEURS EN LIGNE
# ─────────────────────────────────────────────

@router.get("/online/{user_id}")
def check_online(user_id: str, current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    return {"user_id": user_id, "online": manager.is_online(user_id)}


# ─────────────────────────────────────────────
# ✏️ MODIFIER MESSAGE
# ─────────────────────────────────────────────

@router.put("/edit/{message_id}", response_model=MessageResponse)
def edit_message(message_id: UUID, content: str, user_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_same_user_or_admin(current_user, user_id)
    message = db.query(Message).filter(
        Message.id == message_id,
        Message.sender_id == user_id
    ).first()
    if not message:
        raise HTTPException(status_code=404, detail="Message introuvable")
    if message.fichier_url:
        raise HTTPException(status_code=400, detail="Impossible de modifier un message avec fichier")
    message.content = content
    message.edited = True
    db.commit()
    db.refresh(message)
    return message


# ─────────────────────────────────────────────
# 🗑️ SUPPRIMER MESSAGE
# ─────────────────────────────────────────────

@router.delete("/delete/{message_id}", status_code=status.HTTP_200_OK)
def delete_message(message_id: UUID, user_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_same_user_or_admin(current_user, user_id)
    message = db.query(Message).filter(
        Message.id == message_id,
        Message.sender_id == user_id
    ).first()
    if not message:
        raise HTTPException(status_code=404, detail="Message introuvable")
    if message.fichier_url:
        try:
            filename = message.fichier_url.split("/")[-1]
            delete_fichier(filename)
        except Exception:
            pass
    db.delete(message)
    db.commit()
    return {"message": "Message supprimé avec succès"}


# ─────────────────────────────────────────────
# 📎 ENVOYER FICHIER DANS LE CHAT
# ─────────────────────────────────────────────

@router.post("/envoyer-fichier", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def envoyer_fichier(
    sender_id: UUID,
    recipient_id: UUID,
    fichier: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_same_user_or_admin(current_user, sender_id)
    import re

    destinataire = db.query(Utilisateur).filter(Utilisateur.id == recipient_id).first()
    if not destinataire:
        raise HTTPException(status_code=404, detail="Destinataire introuvable")
    if destinataire.role.upper() == "ADMIN":
        raise HTTPException(status_code=403, detail="Impossible d'envoyer un message à l'admin")

    allowed_types = {"application/pdf", "image/jpeg", "image/png", "image/webp", "text/plain"}
    if fichier.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Type de fichier non autorisé")
    contenu = await fichier.read()
    if len(contenu) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Fichier trop volumineux (max 10MB)")
    filename = fichier.filename or "fichier"
    safe_filename = re.sub(r"[^\w.\-]", "_", filename)
    file_path = f"{uuid.uuid4()}_{safe_filename}"
    fichier_url = upload_fichier(contenu, file_path, fichier.content_type)

    message = Message(
        id=uuid.uuid4(),
        sender_id=sender_id,
        recipient_id=recipient_id,
        content=f"[Fichier: {filename}]",
        timestamp=datetime.now(timezone.utc),
        seen=False,
        edited=False,
        fichier_url=fichier_url,
        fichier_nom=safe_filename,
    )
    db.add(message)
    db.commit()
    db.refresh(message)

    message_data = {
        "type": "message",
        "id": str(message.id),
        "sender_id": str(message.sender_id),
        "recipient_id": str(message.recipient_id),
        "content": message.content,
        "timestamp": message.timestamp.isoformat(),
        "seen": message.seen,
        "edited": message.edited,
        "fichier_url": fichier_url,
        "fichier_nom": safe_filename,
    }
    await manager.send_to_user(str(recipient_id), message_data)
    return message


# ─────────────────────────────────────────────
# 💬 CONVERSATIONS RÉCENTES
# ─────────────────────────────────────────────

@router.get("/conversations/{user_id}")
def get_conversations(user_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_same_user_or_admin(current_user, user_id)
    sent_to = db.query(Message.recipient_id).filter(Message.sender_id == user_id)
    received_from = db.query(Message.sender_id).filter(Message.recipient_id == user_id)
    contact_ids = {row[0] for row in sent_to.union(received_from).all()}

    excluded_ids = get_excluded_assistant_ids(db)

    poly = with_polymorphic(Utilisateur, [Docteur, Assistant])
    result = []
    for contact_id in contact_ids:
        contact_user = db.query(poly).filter(poly.id == contact_id).first()
        if not contact_user:
            continue
        if contact_user.role.upper() == "ASSISTANT" and str(contact_user.id) in excluded_ids:
            continue

        last_msg = (
            db.query(Message)
            .filter(
                or_(
                    (Message.sender_id == user_id) & (Message.recipient_id == contact_id),
                    (Message.sender_id == contact_id) & (Message.recipient_id == user_id),
                )
            )
            .order_by(Message.timestamp.desc())
            .first()
        )
        if not last_msg:
            continue

        result.append({
            "contact": {
                "id": str(contact_user.id),
                "nom": contact_user.nom,
                "prenom": contact_user.prenom,
                "role": contact_user.role,
                "avatar_url": contact_user.avatar_url,
            },
            "lastMessage": {
                "id": str(last_msg.id),
                "sender_id": str(last_msg.sender_id),
                "recipient_id": str(last_msg.recipient_id),
                "content": last_msg.content,
                "timestamp": last_msg.timestamp.isoformat(),
                "seen": last_msg.seen,
                "edited": last_msg.edited,
                "fichier_url": last_msg.fichier_url,
                "fichier_nom": last_msg.fichier_nom,
            },
        })

    result.sort(key=lambda x: x["lastMessage"]["timestamp"], reverse=True)
    return result