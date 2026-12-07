import html2canvas from "html2canvas";
import jsPDF from "jspdf";

import type { DoctorProfile, PatientDetail } from "@/types/patient";
import type { MedicalReportDraft } from "@/components/patient/PatientReportsSection";

type DownloadMedicalReportPdfParams = {
  report: MedicalReportDraft;
  patient: PatientDetail;
  doctorProfile: DoctorProfile | null;
};

function safe(value: unknown, fallback = "Non renseigné") {
  if (value === null || value === undefined || value === "") return fallback;
  const text = String(value).trim();
  return text ? text : fallback;
}

function escapeHtml(value: unknown) {
  return safe(value, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function preserve(value: unknown) {
  return escapeHtml(value).replace(/\n/g, "<br />");
}

function getDoctorValue(doctorProfile: DoctorProfile | null, keys: string[]) {
  const source = (doctorProfile || {}) as any;

  for (const key of keys) {
    if (source[key]) return source[key];
  }

  return "";
}

function getPatientValue(patient: PatientDetail, keys: string[]) {
  const source = (patient || {}) as any;

  for (const key of keys) {
    if (source[key]) return source[key];
  }

  return "";
}

function patientFullName(patient: PatientDetail) {
  const prenom = getPatientValue(patient, ["prenom", "first_name"]);
  const nom = getPatientValue(patient, ["nom", "last_name"]);
  return `${safe(prenom, "")} ${safe(nom, "")}`.trim() || "Patient";
}

function formatDate(value?: string | null) {
  if (!value) return "Non renseigné";

  try {
    return new Date(value).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return value;
  }
}

function reportDate(value?: string | null) {
  if (!value) return new Date().toLocaleDateString("fr-FR");

  try {
    return new Date(value).toLocaleDateString("fr-FR");
  } catch {
    return value;
  }
}

function infoCard(label: string, value: unknown) {
  return `
    <div style="background:#f8fafc; border-radius:12px; padding:13px 15px; min-height:56px;">
      <div style="font-size:10px; font-weight:800; color:#94a3b8; margin-bottom:5px;">${label}</div>
      <div style="font-size:13px; font-weight:800; color:#13213a;">${escapeHtml(value || "Non renseigné")}</div>
    </div>
  `;
}

function sectionTitle(icon: string, title: string) {
  return `
    <div style="display:flex; align-items:center; gap:8px; margin:22px 0 10px;">
      <div style="width:4px; height:20px; background:#173f73; border-radius:4px;"></div>
      <div style="font-size:14px; color:#173f73;">${icon}</div>
      <div style="font-size:15px; font-weight:900; color:#13213a;">${title}</div>
    </div>
  `;
}

function textBox(content: unknown, options?: { blue?: boolean }) {
  const background = options?.blue ? "#eaf4ff" : "#f8fafc";
  const color = options?.blue ? "#173f73" : "#334155";

  return `
    <div style="background:${background}; border-radius:12px; padding:14px 16px; font-size:12px; line-height:1.7; color:${color}; white-space:normal;">
      ${preserve(content || "Non renseigné")}
    </div>
  `;
}

function chipList(value: unknown) {
  const raw = safe(value, "");
  if (!raw || raw === "Non renseigné") {
    return `<span style="display:inline-block; border:1px solid #e2e8f0; border-radius:999px; padding:6px 13px; color:#64748b; font-size:11px;">Non renseigné</span>`;
  }

  const items = raw
    .split(/\n|,|;/)
    .map((item) => item.trim())
    .filter(Boolean);

  return items
    .map(
      (item) =>
        `<span style="display:inline-block; border:1px solid #e2e8f0; border-radius:999px; padding:6px 13px; margin:0 6px 6px 0; color:#475569; background:#ffffff; font-size:11px;">${escapeHtml(item)}</span>`
    )
    .join("");
}

function extractMedicationRows(ordonnances: unknown) {
  const raw = safe(ordonnances, "");
  if (!raw || raw === "Non renseigné" || raw.includes("Aucune ordonnance")) {
    return [];
  }

  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("•") || line.startsWith("-"))
    .map((line) => {
      const cleaned = line.replace(/^•|-/, "").trim();
      const parts = cleaned.split("—").map((part) => part.trim());

      return {
        medicament: parts[0] || cleaned,
        dosage: parts[1] || "Non renseigné",
        duree: parts[2] || "Non renseigné",
      };
    });
}

function ordonnanceTable(content: unknown) {
  const rows = extractMedicationRows(content);

  if (!rows.length) {
    return textBox(content || "Aucune ordonnance enregistrée.");
  }

  return `
    <table style="width:100%; border-collapse:separate; border-spacing:0; overflow:hidden; border:1px solid #e5eaf2; border-radius:12px; font-size:12px;">
      <thead>
        <tr style="background:#f8fafc; color:#64748b;">
          <th style="padding:12px 14px; text-align:left; font-size:10px; letter-spacing:0.05em;">MÉDICAMENT</th>
          <th style="padding:12px 14px; text-align:left; font-size:10px; letter-spacing:0.05em;">DOSAGE</th>
          <th style="padding:12px 14px; text-align:left; font-size:10px; letter-spacing:0.05em;">DURÉE</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row) => `
              <tr>
                <td style="padding:12px 14px; border-top:1px solid #edf2f7; font-weight:800; color:#13213a;">${escapeHtml(row.medicament)}</td>
                <td style="padding:12px 14px; border-top:1px solid #edf2f7; color:#475569;">${escapeHtml(row.dosage)}</td>
                <td style="padding:12px 14px; border-top:1px solid #edf2f7; color:#475569;">${escapeHtml(row.duree)}</td>
              </tr>
            `
          )
          .join("")}
      </tbody>
    </table>
  `;
}

function imgTag(url: string, style: string) {
  if (!url) return "";
  return `<img src="${escapeHtml(url)}" style="${style}" />`;
}

export async function downloadMedicalReportAsPdf({
  report,
  patient,
  doctorProfile,
}: DownloadMedicalReportPdfParams) {
  const content = report.content || {};
  const validationDate = report.validatedAt || report.createdAt;

  const doctorName =
    getDoctorValue(doctorProfile, ["nom_complet", "fullName", "name"]) ||
    `Dr. ${getDoctorValue(doctorProfile, ["prenom"])} ${getDoctorValue(doctorProfile, ["nom"])}`.trim() ||
    "Médecin";

  const specialite = getDoctorValue(doctorProfile, ["specialite", "speciality"]);
  const etablissement =
    getDoctorValue(doctorProfile, ["hopital", "cabinet", "etablissement"]) ||
    "Établissement non renseigné";
  const adresse = getDoctorValue(doctorProfile, ["addresse", "adresse", "address"]);
  const ville =
    getDoctorValue(doctorProfile, ["ville", "city"]) ||
    (adresse ? String(adresse).split(",").at(-1)?.trim() : "");
  const telephone = getDoctorValue(doctorProfile, [
    "telephone",
    "phone",
    "numero_telephone",
  ]);
  const email = getDoctorValue(doctorProfile, ["email"]);
  const rpps = getDoctorValue(doctorProfile, ["rpps", "numero_ordre", "ordre"]);
  const signatureUrl = getDoctorValue(doctorProfile, [
    "signature_url",
    "signatureUrl",
    "signature",
  ]);
  const cachetUrl = getDoctorValue(doctorProfile, [
    "cachet_url",
    "cachetUrl",
    "cachet",
    "stamp_url",
    "stampUrl",
  ]);

  const wrapper = document.createElement("div");
  wrapper.style.position = "fixed";
  wrapper.style.left = "-10000px";
  wrapper.style.top = "0";
  wrapper.style.width = "794px";
  wrapper.style.background = "#ffffff";
  wrapper.style.padding = "0";
  wrapper.style.fontFamily =
    "Inter, Arial, Helvetica, sans-serif";

  wrapper.innerHTML = `
    <div style="width:794px; min-height:1123px; background:#ffffff; color:#13213a; padding:34px 40px; box-sizing:border-box;">
      <header style="text-align:center; padding-bottom:22px; border-bottom:1px solid #eef2f7; margin-bottom:22px;">
        <div style="display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:10px; background:#173f73; color:#ffffff; font-size:18px; margin-bottom:6px;">⚕</div>
        <div style="font-size:22px; font-weight:900; color:#13213a;">NavinMed</div>
        <div style="font-size:19px; font-weight:900; color:#173f73; margin-top:12px;">Rapport de Consultation Médicale</div>
        <div style="font-size:12px; color:#94a3b8; margin-top:7px;">
          ${escapeHtml(etablissement)} · ${reportDate(validationDate)}
        </div>
      </header>

      ${sectionTitle("👤", "Informations du patient")}
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:14px;">
        ${infoCard("Nom complet", patientFullName(patient))}
        ${infoCard("Date de naissance", formatDate(getPatientValue(patient, ["date_naissance", "birthdate"])))}
        ${infoCard("Âge", safe(getPatientValue(patient, ["age"]), "Non renseigné"))}
        ${infoCard("Sexe", getPatientValue(patient, ["sexe", "gender"]))}
        ${infoCard("Groupe sanguin", getPatientValue(patient, ["groupe_sanguin", "blood_type"]))}
        ${infoCard("Allergies", getPatientValue(patient, ["allergies", "allergies_connues"]))}
      </div>

      ${sectionTitle("📅", "Détails de la consultation")}
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">
        ${infoCard("Médecin traitant", doctorName)}
        ${infoCard("Spécialité", specialite)}
        ${infoCard("Date", reportDate(validationDate))}
        ${infoCard("Établissement", etablissement)}
      </div>
      <div style="margin-top:14px;">
        ${infoCard("Motif de consultation", content.motif || "Non renseigné")}
      </div>

      ${sectionTitle("🧾", "Diagnostic & Symptômes")}
      <div style="background:#eaf4ff; border-radius:12px; padding:14px 16px; margin-bottom:10px;">
        <div style="font-size:11px; font-weight:900; color:#173f73; letter-spacing:0.04em;">DIAGNOSTIC PRINCIPAL</div>
        <div style="font-size:14px; font-weight:900; color:#13213a; margin-top:7px;">
          ${escapeHtml(content.diagnostic_principal || "À déterminer")}
        </div>
      </div>

      <div style="background:#f8fafc; border-radius:12px; padding:14px 16px; margin-bottom:10px;">
        <div style="font-size:11px; font-weight:800; color:#94a3b8; margin-bottom:8px;">Diagnostics secondaires</div>
        ${chipList(content.diagnostics_secondaires || "Non renseigné")}
      </div>

      <div style="background:#f8fafc; border-radius:12px; padding:14px 16px;">
        <div style="font-size:11px; font-weight:800; color:#94a3b8; margin-bottom:8px;">Symptômes & observations</div>
        <div style="font-size:12px; line-height:1.7; color:#334155;">${preserve(content.symptomes || "Non renseigné")}</div>
      </div>

      ${sectionTitle("📌", "Antécédents pertinents")}
      ${textBox(content.antecedents)}

      ${sectionTitle("🩺", "Examen clinique")}
      ${textBox(content.examen)}

      ${sectionTitle("📄", "Documents analysés")}
      ${textBox(content.documents_analyses)}

      ${sectionTitle("💊", "Ordonnance / Traitements")}
      ${ordonnanceTable(content.ordonnances)}

      ${sectionTitle("✅", "Conclusion")}
      ${textBox(content.conclusion, { blue: true })}

      ${sectionTitle("📋", "Recommandations")}
      ${textBox(content.recommandations)}

      ${
        content.note_medecin
          ? `${sectionTitle("✍", "Note du médecin")}${textBox(content.note_medecin)}`
          : ""
      }

      <div style="height:40px;"></div>

      <footer style="border-top:1px solid #eef2f7; padding-top:22px; display:flex; justify-content:space-between; align-items:flex-end; page-break-inside:avoid;">
        <div style="font-size:12px; line-height:1.7; color:#b1bdcb; max-width:430px;">
          Document généré par NavinMed IA<br />
          Ce rapport est fourni à titre informatif et doit être validé par le médecin traitant.
        </div>

        <div style="width:250px; text-align:center;">
          <div style="font-size:12px; color:#a6b2c2; border-bottom:3px solid #173f73; padding-bottom:8px; margin-bottom:10px;">
            ${escapeHtml(ville || "Lieu non renseigné")} · RPPS: ${escapeHtml(rpps || "Non renseigné")}
          </div>

          <div style="min-height:88px; display:flex; align-items:center; justify-content:center; gap:10px;">
            ${
              signatureUrl
                ? imgTag(signatureUrl, "max-width:135px; max-height:70px; object-fit:contain;")
                : `<span style="font-size:11px; color:#b1bdcb;">Signature non renseignée</span>`
            }
            ${
              cachetUrl
                ? imgTag(cachetUrl, "max-width:92px; max-height:82px; object-fit:contain;")
                : `<span style="font-size:11px; color:#b1bdcb;">Cachet non renseigné</span>`
            }
          </div>

          <div style="font-size:16px; font-weight:900; color:#173f73;">${escapeHtml(doctorName)}</div>
          <div style="font-size:12px; color:#a6b2c2;">Signature & Cachet</div>
        </div>
      </footer>
    </div>
  `;

  document.body.appendChild(wrapper);

  try {
    const canvas = await html2canvas(wrapper, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
    });

    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let position = 0;
    let remaining = imgHeight;

    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    remaining -= pageHeight;

    while (remaining > 0) {
      position -= pageHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      remaining -= pageHeight;
    }

    const patientName = patientFullName(patient).replace(/\s+/g, "_");
    pdf.save(`rapport-medical-${patientName}-${report.id.slice(0, 8)}.pdf`);
  } finally {
    wrapper.remove();
  }
}