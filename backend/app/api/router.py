from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.maps import router as maps_router
from app.api.v1.docteur import router as docteur_router
from app.api.v1.avis import router as avis_router
from app.api.v1.consultation import router as consultation_router
from app.api.v1.ordonnance import router as ordonnance_router
from app.api.v1.dossier_medical import router as dossier_medical_router
from app.api.v1.document import router as document_router
from app.api.v1.message import router as message_router
from app.api.v1.message_ai import router as message_ai_router
from app.api.v1.notification_sms import router as notification_sms_router
from app.api.v1.notification import router as notification_router
from app.api.v1.rapport_medical import router as rapport_medical_router
from app.api.v1.recommendation import router as recommendation_router
from app.api.v1.assistant_ai import router as assistant_ai_router
from app.api.v1.admin import router as admin_router
from app.api.v1.utilisateur import router as utilisateur_router
from app.api.v1.rendez_vous import router as rendez_vous_router
from app.api.v1.patients import router as patients_router
from app.api.v1.assistant import router as assistant_router
from app.api.v1.disponibilite import router as disponibilite_router
from app.api.v1.ai_recommendation import router as ai_recommendation_router
router = APIRouter()

router.include_router(auth_router)

# IMPORTANT: maps_router must be before docteur_router
# because /docteurs/nearby must be matched before /docteurs/{docteur_id}
router.include_router(maps_router)
router.include_router(docteur_router)

router.include_router(consultation_router)
router.include_router(ordonnance_router)
router.include_router(dossier_medical_router)
router.include_router(document_router)
router.include_router(message_router)
router.include_router(message_ai_router)
router.include_router(notification_sms_router)
router.include_router(notification_router)
router.include_router(rapport_medical_router)
router.include_router(recommendation_router)
router.include_router(assistant_ai_router)
router.include_router(admin_router)
router.include_router(utilisateur_router)
router.include_router(rendez_vous_router)
router.include_router(patients_router)
router.include_router(assistant_router)
router.include_router(disponibilite_router)
router.include_router(avis_router)
router.include_router(ai_recommendation_router)
api_router = router