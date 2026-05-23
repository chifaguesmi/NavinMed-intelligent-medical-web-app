from sqlalchemy.orm import Session
from app.models.message import Message
from app.repositories.base_repo import BaseRepository
import uuid

class MessageRepository(BaseRepository[Message]):
    def __init__(self, db: Session):
        super().__init__(db, Message)

    def get_by_sender(self, sender_id: uuid.UUID):
        return self.db.query(Message)\
            .filter(Message.sender_id == sender_id)\
            .all()

    def get_by_recipient(self, recipient_id: uuid.UUID):
        return self.db.query(Message)\
            .filter(Message.recipient_id == recipient_id)\
            .all()

    def get_conversation(self, user1_id: uuid.UUID, user2_id: uuid.UUID):
        return self.db.query(Message).filter(
            (
                (Message.sender_id == user1_id) &
                (Message.recipient_id == user2_id)
            ) | (
                (Message.sender_id == user2_id) &
                (Message.recipient_id == user1_id)
            )
        ).order_by(Message.timestamp).all()

    def get_unseen(self, recipient_id: uuid.UUID):
        return self.db.query(Message).filter(
            Message.recipient_id == recipient_id,
            Message.seen == False
        ).all()