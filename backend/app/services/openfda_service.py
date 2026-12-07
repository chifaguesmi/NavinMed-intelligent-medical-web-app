import logging
import httpx
import uuid
from datetime import datetime
from sqlalchemy.orm import Session
from app.core.database import SessionLocal

logger = logging.getLogger(__name__)

OPENFDA_BASE = "https://api.fda.gov/drug"

async def sync_drug_recalls(db: Session = None):
    close_db = False
    if db is None:
        db = SessionLocal()
        close_db = True

    try:
        _timeout = httpx.Timeout(connect=5.0, read=15.0, write=5.0, pool=5.0)
        async with httpx.AsyncClient(timeout=_timeout) as client:
            response = await client.get(
                f"{OPENFDA_BASE}/enforcement.json",
                params={
                    "limit": 50,
                    "sort": "report_date:desc"
                }
            )
            data = response.json()

        results = data.get("results", [])
        logger.info(f"OpenFDA : {len(results)} résultats reçus")
        inserted = 0

        from app.models.drug_alert import DrugAlert

        for recall in results:
            openfda_id = recall.get("recall_number")

            if not openfda_id:
                continue

            exists = db.query(DrugAlert).filter(
                DrugAlert.openfda_id == openfda_id
            ).first()

            if exists:
                continue

            classification = recall.get("classification", "")
            severity_map = {
                "Class I": "critical",
                "Class II": "danger",
                "Class III": "warning"
            }
            severity = severity_map.get(classification, "info")

            product_desc = recall.get("product_description", "")
            openfda_data = recall.get("openfda", {})
            generic_names = openfda_data.get("generic_name", [])
            molecule = generic_names[0] if generic_names else ""

            report_date_str = recall.get("report_date", "")
            alert_date = None
            if report_date_str:
                try:
                    alert_date = datetime.strptime(report_date_str, "%Y%m%d").date()
                except ValueError:
                    alert_date = None

            new_alert = DrugAlert(
                id=uuid.uuid4(),
                molecule_name=molecule or product_desc[:100],
                alert_type="recall",
                severity=severity,
                title=product_desc[:500],
                description=recall.get("reason_for_recall", ""),
                source="openfda",
                openfda_id=openfda_id,
                is_active=True,
                alert_date=alert_date
            )
            db.add(new_alert)
            inserted += 1

        db.commit()
        logger.info(f"OpenFDA sync : {inserted} nouvelles alertes insérées")
        return inserted

    except (httpx.TimeoutException, httpx.ConnectError, httpx.NetworkError) as e:
        logger.warning(f"OpenFDA API injoignable : {e}")
        return 0
    except Exception as e:
        db.rollback()
        logger.error(f"OpenFDA sync erreur : {e}")
        return 0
    finally:
        if close_db:
            db.close()