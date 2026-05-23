import io
import requests
import os
from datetime import datetime
from dotenv import load_dotenv  # ✅ ajoute ceci
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
load_dotenv()  

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_KEY")  # service role key
BUCKET = "documents"


def generate_consultation_pdf(consultation) -> bytes:
    """Génère un PDF à partir des notes de consultation."""
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    # Header
    c.setFillColor(colors.HexColor("#1a56db"))
    c.rect(0, height - 80, width, 80, fill=True, stroke=False)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 20)
    c.drawString(40, height - 45, "NavinMed")
    c.setFont("Helvetica", 11)
    c.drawString(40, height - 65, "Compte rendu de consultation")

    # Date
    c.setFillColor(colors.HexColor("#6b7280"))
    c.setFont("Helvetica", 9)
    c.drawRightString(width - 40, height - 90, f"Généré le {datetime.now().strftime('%d/%m/%Y à %H:%M')}")

    # Info consultation
    y = height - 130
    c.setFillColor(colors.HexColor("#111827"))
    c.setFont("Helvetica-Bold", 12)
    c.drawString(40, y, "Informations de la consultation")
    y -= 20

    c.setFont("Helvetica", 11)
    c.setFillColor(colors.HexColor("#374151"))

    infos = [
        ("Patient", consultation.patient_nom),
        ("Âge", f"{consultation.patient_age} ans"),
        ("Date", consultation.date_consultation.strftime("%d/%m/%Y à %H:%M") if consultation.date_consultation else "--"),
        ("Motif", consultation.motif),
        ("Statut", consultation.statut or "En attente"),
    ]

    for label, value in infos:
        c.setFont("Helvetica-Bold", 10)
        c.setFillColor(colors.HexColor("#6b7280"))
        c.drawString(40, y, f"{label} :")
        c.setFont("Helvetica", 10)
        c.setFillColor(colors.HexColor("#111827"))
        c.drawString(160, y, str(value))
        y -= 18

    # Separator
    y -= 10
    c.setStrokeColor(colors.HexColor("#e5e7eb"))
    c.line(40, y, width - 40, y)
    y -= 25

    # Notes
    c.setFont("Helvetica-Bold", 12)
    c.setFillColor(colors.HexColor("#111827"))
    c.drawString(40, y, "Notes de consultation")
    y -= 20

    c.setFont("Helvetica", 10)
    c.setFillColor(colors.HexColor("#374151"))

    note_text = consultation.note or "Aucune note rédigée."
    # Word wrap
    max_width = width - 80
    words = note_text.split()
    line = ""
    for word in words:
        test_line = f"{line} {word}".strip()
        if c.stringWidth(test_line, "Helvetica", 10) < max_width:
            line = test_line
        else:
            if y < 60:
                c.showPage()
                y = height - 60
            c.drawString(40, y, line)
            y -= 16
            line = word
    if line:
        if y < 60:
            c.showPage()
            y = height - 60
        c.drawString(40, y, line)

    # Footer
    c.setFont("Helvetica", 8)
    c.setFillColor(colors.HexColor("#9ca3af"))
    c.drawCentredString(width / 2, 30, "NavinMed — Plateforme médicale intelligente")

    c.save()
    buffer.seek(0)
    return buffer.read()


def upload_pdf_to_supabase(pdf_bytes: bytes, consultation_id: str) -> str:
    """Upload ou remplace le PDF dans Supabase Storage."""
    filename = f"consultations/consultation_{consultation_id}.pdf"
    url = f"{SUPABASE_URL}/storage/v1/object/{BUCKET}/{filename}"

    headers = {
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/pdf",
        "x-upsert": "true",  # ✅ overwrite si existe déjà
    }

    response = requests.put(url, headers=headers, data=pdf_bytes)

    if response.status_code not in (200, 201):
        raise Exception(f"Supabase upload failed: {response.text}")

    # Return public URL
    public_url = f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET}/{filename}"
    return public_url


def generate_and_upload_pdf(consultation) -> str:
    """Génère le PDF et l'uploade — retourne l'URL publique."""
    pdf_bytes = generate_consultation_pdf(consultation)
    return upload_pdf_to_supabase(pdf_bytes, str(consultation.id))