import uuid
from fastapi import APIRouter, Depends, UploadFile, File, Form
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.services.document_service import DocumentService

router = APIRouter(prefix="/documents", tags=["documents"])

@router.post("/upload")
async def upload_document(
    file:            UploadFile = File(...),
    patient_id:      uuid.UUID  = Form(...),
    doc_type:        str        = Form(...),
    consultation_id: uuid.UUID  = Form(None),
    db:              Session    = Depends(get_db),
):
    service = DocumentService(db)
    document = await service.upload_document(
        file=file,
        patient_id=patient_id,
        doc_type=doc_type,
        consultation_id=consultation_id,
    )
    return document

@router.get("/patient/{patient_id}")
def get_patient_documents(patient_id: uuid.UUID, db: Session = Depends(get_db)):
    service = DocumentService(db)
    return service.get_patient_documents(patient_id)

@router.delete("/{document_id}")
def delete_document(document_id: uuid.UUID, db: Session = Depends(get_db)):
    service = DocumentService(db)
    success = service.delete_document(document_id)
    if not success:
        return {"error": "Document not found"}
    return {"message": "Document deleted successfully"}