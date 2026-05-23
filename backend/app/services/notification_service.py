from sqlalchemy.orm import Session
from uuid import UUID, uuid4
from datetime import datetime, timezone

from app.models.notification import Notification
from app.api.v1.message import manager


async def create_and_send_notification(
    db: Session,
    recipient_id: UUID,
    message: str,
    type: str = "info",
):
    # 1. Save to DB
    notification = Notification(
        id=uuid4(),
        recipient_id=recipient_id,
        message=message,
        type=type,
        date_envoi=datetime.now(timezone.utc),
        lu=False,
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)

    # 2. Send real-time via WebSocket if user is connected
    await manager.send_to_user(str(recipient_id), {
        "type":       "notification",
        "id":         str(notification.id),
        "message":    message,
        "notif_type": type,
        "lu":         False,
        "date_envoi": notification.date_envoi.isoformat(),
    })

    return notification