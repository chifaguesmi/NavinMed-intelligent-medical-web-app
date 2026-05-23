import uuid
from fastapi import UploadFile
from app.core.supabase import supabase
from app.core.config import settings
from app.models.document import Document
from app.repositories.document_repo import DocumentRepository
from sqlalchemy.orm import Session

class DocumentService:

    def __init__(self, db: Session):
        self.repo = DocumentRepository(db)

    async def upload_document(
        self,
        file: UploadFile,
        patient_id: uuid.UUID,
        doc_type: str,
        consultation_id: uuid.UUID = None,
    ) -> Document:

        # Read file content
        file_bytes = await file.read()
        filename   = f"{uuid.uuid4()}_{file.filename}"
        path       = f"patients/{patient_id}/{filename}"

        # Upload to Supabase Storage
        supabase.storage.from_(settings.SUPABASE_BUCKET).upload(
            path=path,
            file=file_bytes,
            file_options={"content-type": file.content_type}
        )

        # Get public URL
        url = supabase.storage.from_(settings.SUPABASE_BUCKET).get_public_url(path)

        # Save in DB
        document = Document(
            id=uuid.uuid4(),
            patient_id=patient_id,
            consultation_id=consultation_id,
            nom=file.filename,
            type=doc_type,
            contenu=url,
        )

        return self.repo.create(document)

    def delete_document(self, document_id: uuid.UUID) -> bool:
        document = self.repo.get_by_id(document_id)
        if not document:
            return False

        # Extract path from URL
        url   = document.contenu
        path  = url.split(f"{settings.SUPABASE_BUCKET}/")[1]

        # Delete from Supabase Storage
        supabase.storage.from_(settings.SUPABASE_BUCKET).remove([path])

        # Delete from DB
        self.repo.delete(document_id)
        return True

    def get_patient_documents(self, patient_id: uuid.UUID):
        return self.repo.get_by_patient(patient_id)