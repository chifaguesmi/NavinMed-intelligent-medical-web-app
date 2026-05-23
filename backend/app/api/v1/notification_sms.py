from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.core.permissions import ensure_docteur_access, ensure_patient_access
from app.models.notification_sms import NotificationSMS
from app.models.patient import Patient
from app.schemas.notification_sms import SMSCreate, SMSResponse, HistoriqueSMSResponse
from app.services.sms import send_sms

router = APIRouter(prefix="/medecins", tags=["SMS"])


@router.post("/{docteur_id}/sms/envoyer", response_model=SMSResponse, status_code=status.HTTP_201_CREATED)
def envoyer_sms(docteur_id: UUID, data: SMSCreate, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_docteur_access(current_user, docteur_id, db)
    patient = ensure_patient_access(current_user, data.patient_id, db)
    if str(patient.docteur_id) != str(docteur_id):
        raise HTTPException(status_code=403, detail="Patient non rattaché à ce médecin")
    statut_sms = "ENVOYE" if send_sms(patient.numero_telephone, data.message) else "ECHEC"
    sms = NotificationSMS(destinataire=patient.numero_telephone, patient_id=data.patient_id, docteur_id=docteur_id, message=data.message, statut=statut_sms)
    db.add(sms)
    db.commit()
    db.refresh(sms)
    return sms


@router.get("/{docteur_id}/sms/historique", response_model=HistoriqueSMSResponse)
def get_historique_sms(docteur_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_docteur_access(current_user, docteur_id, db)
    sms_list = db.query(NotificationSMS).filter(NotificationSMS.docteur_id == docteur_id).all()
    return {"sms": sms_list, "total": len(sms_list)}


@router.get("/{docteur_id}/sms/historique/patient/{patient_id}", response_model=HistoriqueSMSResponse)
def get_historique_sms_patient(docteur_id: UUID, patient_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_docteur_access(current_user, docteur_id, db)
    ensure_patient_access(current_user, patient_id, db)
    sms_list = db.query(NotificationSMS).filter(NotificationSMS.docteur_id == docteur_id, NotificationSMS.patient_id == patient_id).all()
    return {"sms": sms_list, "total": len(sms_list)}


@router.put("/{docteur_id}/sms/{sms_id}/statut")
def update_statut_sms(docteur_id: UUID, sms_id: UUID, statut: str, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_docteur_access(current_user, docteur_id, db)
    sms = db.query(NotificationSMS).filter(NotificationSMS.id == sms_id, NotificationSMS.docteur_id == docteur_id).first()
    if not sms:
        raise HTTPException(status_code=404, detail="SMS introuvable")
    sms.statut = statut
    db.commit()
    return {"message": f"Statut SMS mis à jour : {statut}"}


@router.delete("/{docteur_id}/sms/{sms_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_sms(docteur_id: UUID, sms_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_docteur_access(current_user, docteur_id, db)
    sms = db.query(NotificationSMS).filter(NotificationSMS.id == sms_id, NotificationSMS.docteur_id == docteur_id).first()
    if not sms:
        raise HTTPException(status_code=404, detail="SMS introuvable")
    db.delete(sms)
    db.commit()
