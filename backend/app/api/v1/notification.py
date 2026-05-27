from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.core.permissions import ensure_same_user_or_admin
from app.models.notification import Notification

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("/{user_id}/notifications")
def get_notifications(
    user_id: UUID, 
    db: Session = Depends(get_db), 
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT", "ADMIN"))
):
    ensure_same_user_or_admin(current_user, user_id)
    notifications = db.query(Notification).filter(
        Notification.recipient_id == user_id
    ).order_by(Notification.date_envoi.desc()).all()
    
    return {
        "notifications": [
            {
                "id": str(n.id), 
                "type": n.type, 
                "message": n.message, 
                "lu": n.lu, 
                "date_envoi": n.date_envoi.isoformat() if n.date_envoi else None,
                "assistant_id": str(n.assistant_id) if getattr(n, "assistant_id", None) else None
            }
            for n in notifications
        ],
        "total": len(notifications),
        "non_lues": sum(1 for n in notifications if not n.lu),
    }
@router.put("/{user_id}/notifications/{notification_id}/lu")
def marquer_notification_lue(user_id: UUID, notification_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT", "ADMIN"))):
    ensure_same_user_or_admin(current_user, user_id)
    notif = db.query(Notification).filter(Notification.id == notification_id, Notification.recipient_id == user_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification introuvable")
    notif.lu = True
    db.commit()
    return {"message": "Notification marquée comme lue"}


@router.put("/{user_id}/notifications/tout-lire")
def marquer_toutes_lues(user_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT", "ADMIN"))):
    ensure_same_user_or_admin(current_user, user_id)
    db.query(Notification).filter(Notification.recipient_id == user_id, Notification.lu.is_(False)).update({"lu": True}, synchronize_session=False)
    db.commit()
    return {"message": "Toutes les notifications marquées comme lues"}


@router.delete("/{user_id}/notifications/{notification_id}")
def supprimer_notification(user_id: UUID, notification_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT", "ADMIN"))):
    ensure_same_user_or_admin(current_user, user_id)
    notif = db.query(Notification).filter(Notification.id == notification_id, Notification.recipient_id == user_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification introuvable")
    db.delete(notif)
    db.commit()
    return {"message": "Notification supprimée"}
