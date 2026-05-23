from sqlalchemy import Column, String, Integer, Boolean, ForeignKey, Float
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.models.utilisateur import Utilisateur

class Docteur(Utilisateur):
    __tablename__ = "docteurs"

    id              = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id"), primary_key=True)
    specialite      = Column(String(100), nullable=False)
    rpps            = Column(String(50), unique=True, nullable=False)
    hopital         = Column(String(100), nullable=False)
    addresse        = Column(String(200), nullable=False)
    ordre           = Column(String(100), nullable=False)
    description     = Column(String(255), nullable=True)
    avatar_url      = Column(String, nullable=True)
    experience      = Column(Integer, nullable=False)
    mode_assistant  = Column(Boolean, default=False, nullable=True)

    statut          = Column(String(20), default="SUSPENDU", nullable=False)

    doc_diplome             = Column(String, nullable=True)
    doc_ordre_medecins      = Column(String, nullable=True)
    doc_passeport           = Column(String, nullable=True)
    doc_justificatif        = Column(String, nullable=True)
    docs_visibles           = Column(Boolean, default=False, nullable=False)

    signature_url           = Column(String, nullable=True)
    cachet_url              = Column(String, nullable=True)  
    latitude                = Column(Float, nullable=True)   
    longitude               = Column(Float, nullable=True)   
    region = Column(String(100), nullable=True)
    moyenne_avis = None

    patients            = relationship("Patient", backref="docteur")
    dossiers_medicaux   = relationship("DossierMedical", backref="docteur")
    rendez_vous         = relationship("RendezVous", backref="docteur")
    ordonnances         = relationship("Ordonnance", backref="docteur")
    notifications_sms   = relationship("NotificationSMS", backref="docteur")
    messages_envoyes    = relationship("Message", backref="sender", foreign_keys="[Message.sender_id]")
    messages_recus      = relationship("Message", backref="recipient", foreign_keys="[Message.recipient_id]")
    messages_ai         = relationship("MessageAI", backref="docteur")

    __mapper_args__ = {"polymorphic_identity": "DOCTEUR"}