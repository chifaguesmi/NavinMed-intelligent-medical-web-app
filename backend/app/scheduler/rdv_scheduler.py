"""
rdv_scheduler.py
────────────────
Tâche planifiée : toutes les 15 minutes, vérifie si des RDV en attente
ont leur date dans moins de 2h sans avoir été confirmés ou annulés.
Si oui, envoie une notification RAPPEL_RDV_NON_CONFIRME au médecin.

Utilise APScheduler (pip install apscheduler).

─── Intégration dans main.py ───────────────────────────────────────────
from app.scheduler.rdv_scheduler import start_scheduler

@app.on_event("startup")
def on_startup():
    start_scheduler()
────────────────────────────────────────────────────────────────────────

─── Migration SQL requise ───────────────────────────────────────────────
ALTER TABLE rendez_vous ADD COLUMN IF NOT EXISTS rappel_envoye BOOLEAN DEFAULT FALSE;
─────────────────────────────────────────────────────────────────────────
"""

import uuid as uuid_lib
from datetime import date, datetime, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.notification import Notification
from app.models.rendez_vous import RendezVous


# ── Tâche principale ──────────────────────────────────────────────────────────

def check_rdv_non_confirmes():
    """
    Cherche tous les RDV EN_ATTENTE dont la date_heure est dans les 2h à venir
    et envoie un rappel au médecin si ce n'est pas déjà fait.
    """
    db: Session = SessionLocal()
    try:
        now = datetime.utcnow()
        seuil = now + timedelta(hours=2)

        rdvs = (
            db.query(RendezVous)
            .filter(
                RendezVous.statut == "EN_ATTENTE",
                RendezVous.date_heure > now,
                RendezVous.date_heure <= seuil,
                RendezVous.rappel_envoye.is_(False),   # ← nouveau champ
            )
            .all()
        )

        for rdv in rdvs:
            heure_str = rdv.date_heure.strftime("%H:%M")
            date_str  = rdv.date_heure.strftime("%d/%m/%Y")
            message = (
                f"Rappel : Vous n'avez pas confirmé ni annulé le rendez-vous "
                f"avec {rdv.patient_nom} prévu le {date_str} à {heure_str}. "
                f"Il reste moins de 2h."
            )

            notif = Notification(
                id=uuid_lib.uuid4(),
                recipient_id=rdv.docteur_id,
                message=message,
                type="RAPPEL_RDV_NON_CONFIRME",
                date_envoi=date.today(),
                lu=False,
            )
            db.add(notif)
            rdv.rappel_envoye = True  # ne plus renvoyer ce rappel

        if rdvs:
            db.commit()
            print(f"[Scheduler] {len(rdvs)} rappel(s) envoyé(s)")

    except Exception as e:
        print(f"[Scheduler] Erreur : {e}")
        db.rollback()
    finally:
        db.close()


# ── Démarrage ─────────────────────────────────────────────────────────────────

def start_scheduler():
    scheduler = BackgroundScheduler()
    scheduler.add_job(
        check_rdv_non_confirmes,
        trigger="interval",
        minutes=15,
        id="rappel_rdv",
        replace_existing=True,
    )
    scheduler.start()
    print("[Scheduler] Démarré — vérification toutes les 15 min")
    return scheduler