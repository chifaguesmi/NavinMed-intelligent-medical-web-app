from sqlalchemy.orm import Session
from app.models.admin import Admin
from app.repositories.base_repo import BaseRepository

class AdminRepository(BaseRepository[Admin]):
    def __init__(self, db: Session):
        super().__init__(db, Admin)

    def get_by_email(self, email: str):
        return self.db.query(Admin)\
            .filter(Admin.email == email)\
            .first()