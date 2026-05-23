from sqlalchemy.orm import Session
from uuid import UUID
from app.models.notification import  Notification
from app.schemas.notification import NotificationCreate

class NotificationRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, id:UUID):
        return self.db.query(Notification).filter(Notification.id == id).first()
    
    def get_all(self):
        return self.db.query(Notification).all()

    def create(self, notification: DotificationCreate):
        notification = Notification(**notification.dict())
        self.db.add(notification)
        self.db.commit()
        self.db.refresh(notification)
        return notification
    
    def update(self, id: UUID, data):
        notification = self.get_by_id(id)
        if not notification:
            return None
        for key, value in data.dict(exclude_unset=True).items():
            setattr(notification, key, value)
        self.db.commit()
        self.db.refresh(notification)
        return notification

    def delete(self, id: UUID):
        notification = self.get_by_id(id)
        if not notification:
            return None
        self.db.delete(notification)
        self.db.commit()
        return notification

    def get_by_recipient(self, recipient_id: UUID):
        return self.db.query(Notification).filter(Notification.recipient_id == recipient_id).all()

    def get_unread(self, recipient_id: UUID):
        return self.db.query(Notification).filter(Notification.recipient_id == recipient_id, Notification.lu == False).all()
