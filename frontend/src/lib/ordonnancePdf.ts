import jsPDF from "jspdf";
import { formatDate } from "@/lib/dateUtils";
import type { DoctorProfile, Ordonnance, PatientDetail } from "@/types/patient";
import { calculateAge, pickFirst } from "@/utils/patient";
function getOrdonnanceLines(ordonnance: Ordonnance) {
  if (ordonnance.lignes && ordonnance.lignes.length > 0) {
    return ordonnance.lignes;
  }

  if (ordonnance.medicament) {
    return [
      {
        id: `${ordonnance.id}-legacy`,
        medicament: ordonnance.medicament,
        dosage: ordonnance.dosage,
        duree: ordonnance.duree,
      },
    ];
  }

  return [];
}

function resolveDoctorAssetUrl(value?: string) {
  if (!value) return null;

  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!supabaseUrl) {
    return value;
  }

  const cleanSupabaseUrl = supabaseUrl.replace(/\/+$/, "");
  const cleanValue = value.replace(/^\/+/, "");

  if (cleanValue.startsWith("storage/v1")) {
    return `${cleanSupabaseUrl}/${cleanValue}`;
  }

  return `${cleanSupabaseUrl}/storage/v1/object/public/${cleanValue}`;
}

async function imageUrlToDataUrl(url?: string | null) {
  if (!url) return null;

  try {
    const response = await fetch(url, {
      mode: "cors",
      cache: "force-cache",
    });

    if (!response.ok) {
      console.warn("Impossible de charger l'image PDF:", url, response.status);
      return null;
    }

    const blob = await response.blob();

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();

      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;

      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.warn("Erreur chargement image PDF:", error);
    return null;
  }
}

function getImageFormat(dataUrl: string | null): "PNG" | "JPEG" {
  if (!dataUrl) return "PNG";

  if (dataUrl.startsWith("data:image/jpeg")) return "JPEG";
  if (dataUrl.startsWith("data:image/jpg")) return "JPEG";

  return "PNG";
}

export async function downloadOrdonnanceAsPdf({
  ordonnance,
  patient,
  doctorProfile,
}: {
  ordonnance: Ordonnance;
  patient: PatientDetail;
  doctorProfile: DoctorProfile | null;
}) {
  const signatureUrl = resolveDoctorAssetUrl(
    doctorProfile?.signature_url ||
      doctorProfile?.signature_path ||
      doctorProfile?.signature
  );

  const cachetUrl = resolveDoctorAssetUrl(
    doctorProfile?.cachet_url ||
      doctorProfile?.cachet_path ||
      doctorProfile?.cachet
  );

  const signatureDataUrl = await imageUrlToDataUrl(signatureUrl);
  const cachetDataUrl = await imageUrlToDataUrl(cachetUrl);

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const margin = 52;
  const contentWidth = pageWidth - margin * 2;

  const navy = [27, 58, 107] as const;
  const text = [30, 50, 80] as const;
  const muted = [145, 155, 170] as const;
  const veryMuted = [205, 212, 222] as const;
  const line = [235, 238, 244] as const;
  const card = [248, 250, 253] as const;
  const tableHeader = [239, 242, 248] as const;

  const patientName = `${patient.prenom || ""} ${patient.nom || ""}`.trim();

  const doctorName =
    `Dr. ${doctorProfile?.prenom || ""} ${doctorProfile?.nom || ""}`.trim();

  const finalDoctorName =
    doctorName === "Dr." ? "Dr. Médecin traitant" : doctorName;

  const doctorSpecialite = doctorProfile?.specialite || "Médecin";
  const doctorRpps = doctorProfile?.rpps || "Non renseigné";
  const doctorCity = doctorProfile?.ville || "";
  const doctorEstablishment =
    doctorProfile?.etablissement ||
    doctorProfile?.adresse ||
    "Cabinet médical";

  const age = patient.age || calculateAge(patient.date_naissance);
  const sexe = patient.sexe || "Non renseigné";
  const birthDate = patient.date_naissance
    ? formatDate(patient.date_naissance)
    : "Non renseigné";

  const allergies = pickFirst(
    patient.allergies,
    patient.allergies_connues,
    patient.allergie
  );

  const today = new Date();
  const formattedDate = today.toLocaleDateString("fr-FR");
  const lignes = getOrdonnanceLines(ordonnance);


  const drawHeader = () => {
    let y = 38;

    // Small NavinMed logo block
    doc.setFillColor(navy[0], navy[1], navy[2]);
    doc.roundedRect(pageWidth / 2 - 80, y - 12, 34, 26, 6, 6, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("N", pageWidth / 2 - 63, y + 5, { align: "center" });

    doc.setTextColor(navy[0], navy[1], navy[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("NavinMed", pageWidth / 2 - 35, y + 6);

    y += 32;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text("Ordonnance Médicale", pageWidth / 2, y, {
      align: "center",
    });

    y += 22;

    doc.setTextColor(muted[0], muted[1], muted[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text(
      `${finalDoctorName} · ${doctorSpecialite} · ${doctorEstablishment}`,
      pageWidth / 2,
      y,
      { align: "center" }
    );

    y += 18;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(`Date : ${formattedDate}`, pageWidth / 2, y, {
      align: "center",
    });

    y += 22;

    doc.setDrawColor(line[0], line[1], line[2]);
    doc.setLineWidth(1);
    doc.line(margin, y, pageWidth - margin, y);

    return y + 22;
  };

  const drawPatientCard = (y: number) => {
    doc.setFillColor(card[0], card[1], card[2]);
    doc.roundedRect(margin, y, contentWidth, 76, 8, 8, "F");

    doc.setTextColor(muted[0], muted[1], muted[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Patient", margin + 20, y + 25);

    doc.setTextColor(text[0], text[1], text[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text(patientName || "Patient", margin + 20, y + 45);

    doc.setTextColor(muted[0], muted[1], muted[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);

    const patientLine = `${age ? `${age} ans` : "Âge non renseigné"} · ${sexe} · Né(e) le ${birthDate}`;

    doc.text(patientLine, margin + 20, y + 62);

    if (allergies) {
      doc.text(`Allergies : ${allergies}`, pageWidth - margin - 20, y + 62, {
        align: "right",
      });
    }

    return y + 96;
  };

  const drawMedicationTable = (y: number) => {
  const tableX = margin;
  const tableW = contentWidth;
  const headerH = 28;
  const rowH = 42;

  const col1 = tableX + 16;
  const col2 = tableX + tableW * 0.42;
  const col3 = tableX + tableW * 0.72;

  doc.setFillColor(tableHeader[0], tableHeader[1], tableHeader[2]);
  doc.rect(tableX, y, tableW, headerH, "F");

  doc.setTextColor(text[0], text[1], text[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);

  doc.text("MÉDICAMENT", col1, y + 18);
  doc.text("DOSAGE", col2, y + 18);
  doc.text("DURÉE", col3, y + 18);

  y += headerH;

  const printableLines = lignes.length > 0 ? lignes : [];

  printableLines.forEach((ligne, index) => {
    doc.setFillColor(255, 255, 255);
    doc.rect(tableX, y, tableW, rowH, "F");

    doc.setDrawColor(line[0], line[1], line[2]);
    doc.setLineWidth(0.7);
    doc.line(tableX, y + rowH, tableX + tableW, y + rowH);

    doc.setTextColor(text[0], text[1], text[2]);
    doc.setFont("helvetica", index === 0 ? "bold" : "normal");
    doc.setFontSize(11);

    const medLines = doc.splitTextToSize(
      ligne.medicament || "Médicament non renseigné",
      tableW * 0.34
    );

    const dosageLines = doc.splitTextToSize(
      ligne.dosage || "Non renseigné",
      tableW * 0.25
    );

    const dureeText = ligne.duree
      ? `${ligne.duree} jour(s)`
      : "Non renseignée";

    const dureeLines = doc.splitTextToSize(dureeText, tableW * 0.18);

    doc.text(medLines.slice(0, 2), col1, y + 24);
    doc.text(dosageLines.slice(0, 2), col2, y + 24);
    doc.text(dureeLines.slice(0, 2), col3, y + 24);

    y += rowH;
  });

  if (printableLines.length === 0) {
    doc.setFillColor(255, 255, 255);
    doc.rect(tableX, y, tableW, rowH, "F");

    doc.setTextColor(muted[0], muted[1], muted[2]);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10);
    doc.text("Aucun médicament renseigné.", col1, y + 24);

    y += rowH;
  }

  return y + 28;
};

  const drawFooter = () => {
    const noteY = pageHeight - 145;

    doc.setTextColor(veryMuted[0], veryMuted[1], veryMuted[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(
      "Ce document est une ordonnance médicale officielle. À conserver et présenter en pharmacie.",
      margin,
      noteY
    );

    const sigX = pageWidth - margin - 245;
    const sigY = pageHeight - 120;

    doc.setDrawColor(navy[0], navy[1], navy[2]);
    doc.setLineWidth(1.2);
    doc.line(sigX, sigY, pageWidth - margin, sigY);

    if (signatureDataUrl) {
      doc.addImage(
        signatureDataUrl,
        getImageFormat(signatureDataUrl),
        sigX + 10,
        sigY + 8,
        92,
        36
      );
    }

    if (cachetDataUrl) {
      doc.addImage(
        cachetDataUrl,
        getImageFormat(cachetDataUrl),
        sigX + 128,
        sigY + 2,
        58,
        58
      );
    }

    doc.setTextColor(navy[0], navy[1], navy[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(finalDoctorName, pageWidth - margin, sigY + 32, {
      align: "right",
    });

    doc.setTextColor(muted[0], muted[1], muted[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text("Signature & Cachet", pageWidth - margin, sigY + 51, {
      align: "right",
    });

    const rppsText = doctorCity
      ? `RPPS : ${doctorRpps} · ${doctorCity}`
      : `RPPS : ${doctorRpps}`;

    doc.setTextColor(veryMuted[0], veryMuted[1], veryMuted[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(rppsText, pageWidth - margin, sigY + 69, {
      align: "right",
    });
  };

  let y = drawHeader();
  y = drawPatientCard(y);
  y = drawMedicationTable(y);

  drawFooter();

  const safePatientName = patientName
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "_");

  const safeMedication = (lignes[0]?.medicament || "ordonnance")
  .replace(/[^\w\s-]/g, "")
  .replace(/\s+/g, "_");

  doc.save(`ordonnance_${safePatientName}_${safeMedication}_${Date.now()}.pdf`);
}