"use client";

import {
  useState,
  useEffect,
  useRef,
  type ElementType,
  type KeyboardEvent,
} from "react";
import jsPDF from "jspdf";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import AiSuggestions from "@/components/medical/AiSuggestions";
import api from "@/lib/api";
import {
  Bot,
  Send,
  Loader2,
  Stethoscope,
  Pill,
  Brain,
  FileText,
  AlertCircle,
  User,
  Sparkles,
  Download,
  Edit3,
  Check,
} from "lucide-react";

type Role = "user" | "assistant" | "error";

interface Message {
  role: Role;
  content: string;
}

interface Patient {
  id: string;
  nom?: string;
  prenom?: string;
  email?: string;
}

interface ReportDraft {
  id: string;
  backendReportId?: string;
  patientId: string;
  patientName: string;
  title: string;
  content: string;
  createdAt: string;
}

interface DoctorProfile {
  id?: string;
  nom?: string;
  prenom?: string;
  email?: string;
  specialite?: string;
  rpps?: string;
  ville?: string;
  adresse?: string;
  etablissement?: string;
  signature_url?: string;
  cachet_url?: string;
  signature?: string;
  cachet?: string;
  signature_path?: string;
  cachet_path?: string;
}

const QUICK_ACTIONS = [
  {
    icon: Stethoscope,
    label: "Diagnostic différentiel",
    prompt:
      "Quels sont les diagnostics différentiels pour fièvre + douleurs articulaires chez un adulte ?",
  },
  {
    icon: Pill,
    label: "Interactions médicamenteuses",
    prompt: "Quelles sont les interactions entre Warfarine et Ibuprofène ?",
  },
  {
    icon: Brain,
    label: "Recommandation traitement",
    prompt:
      "Quel est le traitement de première intention pour l'hypertension artérielle stade 1 ?",
  },
  {
    icon: FileText,
    label: "Résumé médical",
    prompt:
      "Donne-moi une structure professionnelle pour résumer un dossier médical.",
  },
];

function makeLocalId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function AideDecisionPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(
    null
  );
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [reports, setReports] = useState<ReportDraft[]>([]);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  const normalizeText = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  const buildDoctorProfile = (data: any): DoctorProfile => {
    const docteur = data?.docteur || data?.doctor || data;

    return {
      id:
        data?.user_id ||
        data?.id ||
        data?.docteur_id ||
        docteur?.id ||
        data?.utilisateur?.id,

      nom: data?.nom || docteur?.nom || data?.utilisateur?.nom,
      prenom: data?.prenom || docteur?.prenom || data?.utilisateur?.prenom,
      email: data?.email || docteur?.email || data?.utilisateur?.email,

      specialite: data?.specialite || docteur?.specialite,
      rpps:
        data?.rpps ||
        data?.numero_rpps ||
        docteur?.rpps ||
        docteur?.numero_rpps,

      ville:
        data?.ville ||
        data?.region ||
        docteur?.ville ||
        docteur?.region,

      adresse:
        data?.adresse ||
        data?.addresse ||
        docteur?.adresse ||
        docteur?.addresse,

      etablissement:
        data?.etablissement ||
        data?.cabinet ||
        docteur?.etablissement ||
        docteur?.cabinet,

      signature_url:
        data?.signature_url ||
        data?.signature ||
        data?.signature_path ||
        data?.signature_medecin ||
        docteur?.signature_url ||
        docteur?.signature ||
        docteur?.signature_path ||
        docteur?.signature_medecin,

      cachet_url:
        data?.cachet_url ||
        data?.cachet ||
        data?.cachet_path ||
        data?.cachet_medecin ||
        docteur?.cachet_url ||
        docteur?.cachet ||
        docteur?.cachet_path ||
        docteur?.cachet_medecin,
    };
  };

  const mergeDefinedDoctorProfile = (
    base: DoctorProfile,
    extra: DoctorProfile
  ) => {
    const merged: DoctorProfile = { ...base };

    Object.entries(extra).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        (merged as any)[key] = value;
      }
    });

    return merged;
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    const loadDoctorAndPatients = async () => {
      try {
        const meResponse = await api.get("/auth/me");
        const me = meResponse.data;

        let profile = buildDoctorProfile(me);

        const currentDoctorId =
          profile.id ||
          me?.user_id ||
          me?.id ||
          me?.docteur_id ||
          me?.docteur?.id ||
          me?.utilisateur?.id;

        if (!currentDoctorId) {
          console.warn("Impossible de déterminer l'identifiant du médecin", me);
          setDoctorProfile(profile);
          return;
        }

        setDoctorId(currentDoctorId);

        try {
          const doctorResponse = await api.get(`/docteurs/${currentDoctorId}`);
          profile = mergeDefinedDoctorProfile(
            profile,
            buildDoctorProfile(doctorResponse.data)
          );
        } catch (error) {
          console.warn(
            "Impossible de charger les détails complets du médecin, utilisation de /auth/me uniquement.",
            error
          );
        }

        setDoctorProfile(profile);

        const patientsResponse = await api.get(
          `/patients/medecin/${currentDoctorId}`
        );

        const loadedPatients = Array.isArray(patientsResponse.data)
          ? patientsResponse.data
          : patientsResponse.data?.patients || [];

        setPatients(loadedPatients);
      } catch (error) {
        console.error("Erreur chargement médecin/patients:", error);
      }
    };

    loadDoctorAndPatients();
  }, []);

  const extractPatientNameFromReportCommand = (query: string) => {
    const normalized = normalizeText(query);

    const isReportCommand =
      normalized.includes("rapport") &&
      normalized.includes("patient") &&
      (normalized.includes("generer") ||
        normalized.includes("genere") ||
        normalized.includes("creer") ||
        normalized.includes("cree"));

    if (!isReportCommand) return null;

    const quotedMatch = query.match(/patient\s+["'«“](.+?)["'»”]/i);
    if (quotedMatch?.[1]) return quotedMatch[1].trim();

    const normalMatch = query.match(
      /rapport(?:\s+m[eé]dical)?\s+(?:pour|du|de)\s+(?:le\s+)?patient\s+(.+)$/i
    );

    if (normalMatch?.[1]) {
      return normalMatch[1].replace(/[.?!]$/, "").trim();
    }

    const fallbackMatch = query.match(/patient\s+(.+)$/i);
    if (fallbackMatch?.[1]) {
      return fallbackMatch[1].replace(/[.?!]$/, "").trim();
    }

    return null;
  };

  const findPatientByName = (name: string) => {
    const target = normalizeText(name);

    return patients.find((patient) => {
      const fullName = normalizeText(
        `${patient.prenom || ""} ${patient.nom || ""}`
      );

      const reverseName = normalizeText(
        `${patient.nom || ""} ${patient.prenom || ""}`
      );

      return (
        fullName === target ||
        reverseName === target ||
        fullName.includes(target) ||
        reverseName.includes(target) ||
        target.includes(fullName) ||
        target.includes(reverseName)
      );
    });
  };

  const resolveDoctorAssetUrl = (value?: string) => {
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
  };

  const imageUrlToDataUrl = async (url?: string | null) => {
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
  };

  const getImageFormat = (dataUrl: string | null) => {
    if (!dataUrl) return "PNG";

    if (dataUrl.startsWith("data:image/jpeg")) return "JPEG";
    if (dataUrl.startsWith("data:image/jpg")) return "JPEG";
    if (dataUrl.startsWith("data:image/png")) return "PNG";

    return "PNG";
  };

  const downloadReportAsPdf = async (report: ReportDraft) => {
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
      orientation: "portrait",
      unit: "pt",
      format: "a4",
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const margin = 36;
    const contentWidth = pageWidth - margin * 2;

    const navy = [27, 58, 107] as const;
    const lightBlue = [235, 243, 255] as const;
    const softCard = [248, 250, 252] as const;
    const border = [226, 232, 240] as const;
    const muted = [148, 163, 184] as const;
    const text = [15, 35, 68] as const;

    const doctorName =
      `Dr. ${doctorProfile?.prenom || ""} ${doctorProfile?.nom || ""}`.trim();
    const finalDoctorName =
      doctorName === "Dr." ? "Dr. Médecin traitant" : doctorName;

    const doctorSpecialite = doctorProfile?.specialite || "Non renseigné";
    const doctorCity = doctorProfile?.ville || "Non renseigné";
    const doctorRpps = doctorProfile?.rpps || "Non renseigné";
    const doctorEstablishment =
      doctorProfile?.etablissement ||
      doctorProfile?.adresse ||
      "Cabinet médical";

    const generatedDate = new Date(report.createdAt);
    const formattedDate = generatedDate.toLocaleDateString("fr-FR");

    const drawRoundedRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      fillColor: readonly [number, number, number] = softCard,
      strokeColor: readonly [number, number, number] = border
    ) => {
      doc.setFillColor(fillColor[0], fillColor[1], fillColor[2]);
      doc.setDrawColor(strokeColor[0], strokeColor[1], strokeColor[2]);
      doc.roundedRect(x, y, w, h, 10, 10, "FD");
    };

    const addFooter = (finalPage: boolean) => {
      const footerY = pageHeight - 112;

      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(1);
      doc.line(margin, footerY - 20, pageWidth - margin, footerY - 20);

      doc.setTextColor(muted[0], muted[1], muted[2]);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text("Document généré par NavinMed IA", margin, footerY + 14);

      doc.setFontSize(9);
      doc.text(
        "Ce rapport est fourni à titre informatif et doit être validé par le médecin traitant.",
        margin,
        footerY + 36
      );

      if (!finalPage) return;

      const sigX = pageWidth - 230;

      doc.setTextColor(muted[0], muted[1], muted[2]);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(`${doctorCity} · RPPS: ${doctorRpps}`, sigX + 115, footerY - 2, {
        align: "center",
      });

      doc.setDrawColor(navy[0], navy[1], navy[2]);
      doc.setLineWidth(1.5);
      doc.line(sigX, footerY + 14, sigX + 205, footerY + 14);

      if (signatureDataUrl) {
        doc.addImage(
          signatureDataUrl,
          getImageFormat(signatureDataUrl),
          sigX + 14,
          footerY + 19,
          90,
          38
        );
      } else {
        doc.setTextColor(muted[0], muted[1], muted[2]);
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.text("Signature non disponible", sigX + 59, footerY + 42, {
          align: "center",
        });
      }

      if (cachetDataUrl) {
        doc.addImage(
          cachetDataUrl,
          getImageFormat(cachetDataUrl),
          sigX + 128,
          footerY + 8,
          70,
          70
        );
      } else {
        doc.setTextColor(muted[0], muted[1], muted[2]);
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.text("Cachet non disponible", sigX + 163, footerY + 72, {
          align: "center",
        });
      }

      doc.setTextColor(navy[0], navy[1], navy[2]);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text(finalDoctorName, sigX + 102, footerY + 88, {
        align: "center",
      });

      doc.setTextColor(muted[0], muted[1], muted[2]);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text("Signature & Cachet", sigX + 102, footerY + 104, {
        align: "center",
      });
    };

    const addPageIfNeeded = (currentY: number, neededHeight: number) => {
      if (currentY + neededHeight > pageHeight - 150) {
        addFooter(false);
        doc.addPage();
        return 54;
      }

      return currentY;
    };

    const drawSectionTitle = (title: string, y: number) => {
      doc.setDrawColor(navy[0], navy[1], navy[2]);
      doc.setLineWidth(3);
      doc.line(margin, y - 3, margin, y + 12);

      doc.setTextColor(text[0], text[1], text[2]);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text(title, margin + 14, y + 8);

      return y + 24;
    };

    const drawInfoCard = (
      label: string,
      value: string,
      x: number,
      y: number,
      w: number,
      h: number
    ) => {
      drawRoundedRect(x, y, w, h);

      doc.setTextColor(muted[0], muted[1], muted[2]);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text(label, x + 12, y + 19);

      doc.setTextColor(text[0], text[1], text[2]);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);

      const lines = doc.splitTextToSize(value || "Non renseigné", w - 24);
      doc.text(lines.slice(0, 2), x + 12, y + 37);
    };

    const drawTextBox = (
      title: string,
      value: string,
      y: number,
      fillColor: readonly [number, number, number] = softCard
    ) => {
      const titleHeight = title ? 18 : 0;
      const lines = doc.splitTextToSize(
        value || "Non renseigné",
        contentWidth - 28
      );
      const h = Math.max(64, titleHeight + lines.length * 14 + 28);

      y = addPageIfNeeded(y, h + 20);

      drawRoundedRect(margin, y, contentWidth, h, fillColor);

      let textY = y + 22;

      if (title) {
        doc.setTextColor(navy[0], navy[1], navy[2]);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text(title.toUpperCase(), margin + 14, textY);
        textY += 20;
      }

      doc.setTextColor(text[0], text[1], text[2]);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.text(lines, margin + 14, textY);

      return y + h + 18;
    };

    const addHeader = () => {
      let y = 32;

      doc.setFillColor(navy[0], navy[1], navy[2]);
      doc.roundedRect(pageWidth / 2 - 80, y - 10, 24, 24, 6, 6, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text("+", pageWidth / 2 - 68, y + 7, { align: "center" });

      doc.setTextColor(text[0], text[1], text[2]);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text("NavinMed", pageWidth / 2 - 46, y + 7);

      y += 44;

      doc.setFontSize(16);
      doc.text("Rapport de Consultation Médicale", pageWidth / 2, y, {
        align: "center",
      });

      y += 20;

      doc.setTextColor(muted[0], muted[1], muted[2]);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`${doctorEstablishment} · ${formattedDate}`, pageWidth / 2, y, {
        align: "center",
      });

      y += 28;

      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(1);
      doc.line(margin, y, pageWidth - margin, y);

      return y + 30;
    };

    const extractSection = (label: string) => {
      const regex = new RegExp(
        `${label}\\s*:?\\s*([\\s\\S]*?)(?=\\n\\s*\\d+\\.|\\n\\s*[A-ZÉÈÀÂÊÎÔÛÇ][^\\n]{2,40}:|$)`,
        "i"
      );

      const match = report.content.match(regex);
      return match?.[1]?.trim() || "";
    };

    let y = addHeader();

    y = drawSectionTitle("Informations du patient", y);

    const cardGap = 12;
    const cardW = (contentWidth - cardGap * 2) / 3;

    drawInfoCard("Nom complet", report.patientName, margin, y, cardW, 48);
    drawInfoCard(
      "Date de naissance",
      "Non renseigné",
      margin + cardW + cardGap,
      y,
      cardW,
      48
    );
    drawInfoCard(
      "Âge",
      "Non renseigné",
      margin + (cardW + cardGap) * 2,
      y,
      cardW,
      48
    );

    y += 62;

    drawInfoCard("Sexe", "Non renseigné", margin, y, cardW, 48);
    drawInfoCard(
      "Groupe sanguin",
      "Non renseigné",
      margin + cardW + cardGap,
      y,
      cardW,
      48
    );

    y += 78;

    y = drawSectionTitle("Détails de la consultation", y);

    const halfW = (contentWidth - cardGap) / 2;

    drawInfoCard("Médecin traitant", finalDoctorName, margin, y, halfW, 48);
    drawInfoCard(
      "Spécialité",
      doctorSpecialite,
      margin + halfW + cardGap,
      y,
      halfW,
      48
    );

    y += 62;

    drawInfoCard("Date", formattedDate, margin, y, halfW, 48);
    drawInfoCard(
      "Établissement",
      doctorEstablishment,
      margin + halfW + cardGap,
      y,
      halfW,
      48
    );

    y += 72;

    y = drawSectionTitle("Rapport médical généré", y);

    const motif =
      extractSection("Motif du rapport") ||
      extractSection("Motif de consultation");

    const contexte =
      extractSection("Contexte clinique") ||
      extractSection("Symptômes rapportés");

    const analyse =
      extractSection("Analyse médicale") ||
      extractSection("Conclusion");

    if (motif) {
      y = drawTextBox("Motif de consultation", motif, y);
    }

    if (contexte) {
      y = drawTextBox("Diagnostic & Symptômes", contexte, y, lightBlue);
    }

    if (analyse) {
      y = drawTextBox("Analyse médicale", analyse, y);
    }

    y = drawTextBox("Contenu complet du rapport", report.content, y);

    y = addPageIfNeeded(y, 170);

    addFooter(true);

    const safePatientName = report.patientName
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "_");

    doc.save(`rapport_${safePatientName}_${Date.now()}.pdf`);
  };

  const generateReportForPatient = async (
    originalQuery: string,
    patientName: string
  ) => {
    if (!doctorId) {
      throw new Error("Impossible de trouver l'identifiant du médecin connecté.");
    }

    const patient = findPatientByName(patientName);

    if (!patient) {
      const availablePatients = patients
        .map((item) => `${item.prenom || ""} ${item.nom || ""}`.trim())
        .filter(Boolean)
        .join(", ");

      throw new Error(
        `Patient introuvable: "${patientName}". Patients disponibles: ${
          availablePatients || "aucun patient chargé"
        }`
      );
    }

    const patientFullName =
      `${patient.prenom || ""} ${patient.nom || ""}`.trim() ||
      patient.email ||
      "Patient";

    const url = `/medecins/${doctorId}/messagerie-ai/generer-rapport`;

    let response;

    try {
      response = await api.post(url, {
        patient_id: patient.id,
        conversation: originalQuery,
      });
    } catch (error: any) {
      if (error?.response?.status === 422) {
        response = await api.post(url, null, {
          params: {
            patient_id: patient.id,
            conversation: originalQuery,
          },
        });
      } else {
        throw error;
      }
    }

    const reportContent =
      response.data?.contenu ||
      response.data?.content ||
      response.data?.rapport ||
      "Rapport généré, mais contenu vide.";

    const report: ReportDraft = {
      id: makeLocalId(),
      backendReportId: response.data?.rapport_id,
      patientId: patient.id,
      patientName: patientFullName,
      title: `Rapport médical - ${patientFullName}`,
      content: reportContent,
      createdAt: new Date().toISOString(),
    };

    setReports((prev) => [report, ...prev]);
    setActiveReportId(report.id);

    return report;
  };

  const sendQuery = async (query: string) => {
    const trimmed = query.trim();

    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const requestedPatientName = extractPatientNameFromReportCommand(trimmed);

      if (requestedPatientName) {
        const report = await generateReportForPatient(
          trimmed,
          requestedPatientName
        );

        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: `J'ai généré un rapport médical pour ${report.patientName}.\n\n${report.content}`,
          },
        ]);

        return;
      }

      const response = await api.post("/ai/chat", {
        query: trimmed,
        language: "fr",
      });

      const answer = response.data?.answer || "Aucune réponse reçue.";

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: answer,
        },
      ]);
    } catch (error: any) {
      console.error("Erreur Assistant IA:", {
        status: error?.response?.status,
        requestUrl: error?.config?.url,
        responseData: error?.response?.data,
        message: error?.message,
      });

      const detail =
        error?.response?.data?.detail ||
        error?.message ||
        "Erreur de connexion au serveur.";

      setMessages((prev) => [
        ...prev,
        {
          role: "error",
          content:
            typeof detail === "string"
              ? detail
              : JSON.stringify(detail, null, 2),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendQuery(input);
    }
  };

  const WelcomeScreen = () => (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 text-center px-8">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-navin-primary to-navin-dark flex items-center justify-center shadow-lg">
        <Bot size={32} className="text-white" />
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-800">Bonjour, docteur</h2>
        <p className="text-slate-500 text-sm mt-1 max-w-sm">
          Posez une question médicale ou demandez un rapport patient. Exemple :
          générer un rapport pour le patient aymen aymen.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 w-full max-w-md">
        {QUICK_ACTIONS.map((action) => (
          <button
            key={action.label}
            onClick={() => sendQuery(action.prompt)}
            disabled={loading}
            className="flex items-center gap-2 bg-white border border-slate-200 hover:border-navin-primary hover:bg-navin-primary/5 text-slate-700 text-xs font-medium px-4 py-3 rounded-xl transition-all text-left shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <action.icon
              size={14}
              className="text-navin-primary flex-shrink-0"
            />
            <span>{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />

      <main
        className="ml-60 flex-1 flex flex-col"
        style={{ height: "100vh", overflow: "hidden" }}
      >
        <div className="bg-gradient-to-r from-navin-dark to-navin-primary px-8 py-5 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                  <Bot size={24} className="text-white" />
                </div>

                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
                </span>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-white">
                    Assistant IA Médical
                  </h1>
                  <div className="flex items-center gap-1 bg-white/15 px-2 py-0.5 rounded-full">
                    <Sparkles size={11} className="text-yellow-300" />
                    <span className="text-white/90 text-xs font-medium">NavinMed AI</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                  <p className="text-white/60 text-xs">
                    Aide à la décision · Rapports médicaux · En ligne
                  </p>
                </div>
              </div>
            </div>

            <NotificationPanel />
          </div>

          <div className="flex items-center gap-3 mt-4">
            <p className="text-white/50 text-xs flex-shrink-0">
              Accès rapide :
            </p>

            <div className="flex gap-2 flex-wrap">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  onClick={() => {
                    sendQuery(action.prompt);
                    window.dispatchEvent(
                      new CustomEvent("ai-quick-action", { detail: action.prompt })
                    );
                  }}
                  disabled={loading}
                  className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white/90 text-xs font-medium px-3 py-1.5 rounded-full transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <action.icon size={12} />
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {messages.length === 0 ? (
                <WelcomeScreen />
              ) : (
                messages.map((message, index) => (
                  <MessageBubble key={index} message={message} />
                ))
              )}

              {loading && <TypingIndicator />}

              <div ref={bottomRef} />
            </div>

            <div className="flex-shrink-0 border-t border-slate-200 bg-white px-6 py-4">
              <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 focus-within:border-navin-primary focus-within:ring-1 focus-within:ring-navin-primary/30 transition-all">
                <Sparkles
                  size={16}
                  className="text-navin-primary flex-shrink-0"
                />

                <input
                  type="text"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                  placeholder="Posez une question ou demandez: générer un rapport pour le patient ..."
                  className="flex-1 bg-transparent text-sm text-slate-800 placeholder-slate-400 outline-none disabled:opacity-50"
                />

                <button
                  onClick={() => sendQuery(input)}
                  disabled={loading || !input.trim()}
                  className="w-8 h-8 bg-navin-primary hover:bg-navin-dark text-white rounded-lg flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                >
                  {loading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                </button>
              </div>

              <p className="text-center text-xs text-slate-400 mt-2">
                NavinMed-AI fournit une aide médicale générale et des brouillons
                de rapports · Toujours valider cliniquement
              </p>
            </div>
          </div>

          <div className="w-80 flex-shrink-0 border-l border-slate-200 bg-white overflow-y-auto hidden lg:block">

            {/* Panneau AiSuggestions — diagnostics, interactions, recommandations */}
            <div className="p-4 border-b border-slate-100">
              <AiSuggestions />
            </div>

            {reports.length > 0 && (
              <div className="p-5 border-b border-slate-200">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                  Rapports générés
                </p>

                <div className="space-y-3">
                  {reports.map((report) => {
                    const isActive = activeReportId === report.id;
                    const isEditing = editingReportId === report.id;

                    return (
                      <div
                        key={report.id}
                        className={`rounded-xl border p-3 ${
                          isActive
                            ? "border-navin-primary bg-navin-primary/5"
                            : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveReportId(report.id)}
                          className="text-left w-full"
                        >
                          <p className="text-sm font-semibold text-slate-800">
                            {report.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {new Date(report.createdAt).toLocaleString("fr-FR")}
                          </p>
                        </button>

                        {isEditing ? (
                          <textarea
                            value={report.content}
                            onChange={(event) => {
                              const value = event.target.value;

                              setReports((prev) =>
                                prev.map((item) =>
                                  item.id === report.id
                                    ? { ...item, content: value }
                                    : item
                                )
                              );
                            }}
                            className="mt-3 w-full h-56 text-xs border border-slate-200 rounded-lg p-2 outline-none focus:ring-1 focus:ring-navin-primary"
                          />
                        ) : (
                          <p className="mt-3 text-xs text-slate-600 line-clamp-6 whitespace-pre-wrap">
                            {report.content}
                          </p>
                        )}

                        <div className="flex gap-2 mt-3">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingReportId(isEditing ? null : report.id)
                            }
                            className="flex-1 text-xs font-semibold px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center gap-1"
                          >
                            {isEditing ? (
                              <>
                                <Check size={12} />
                                Terminer
                              </>
                            ) : (
                              <>
                                <Edit3 size={12} />
                                Modifier
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              await downloadReportAsPdf(report);
                            }}
                            className="flex-1 text-xs font-semibold px-3 py-2 rounded-lg bg-navin-primary text-white hover:bg-navin-dark flex items-center justify-center gap-1"
                          >
                            <Download size={12} />
                            PDF
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                À propos
              </p>

              <div className="space-y-3 text-xs text-slate-600">
                <InfoCard
                  icon={Brain}
                  title="Assistant médical"
                  text="Posez des questions médicales générales et obtenez une réponse structurée."
                />

                <InfoCard
                  icon={AlertCircle}
                  title="Prudence clinique"
                  text="Les réponses et rapports doivent toujours être validés par le médecin."
                />

                <InfoCard
                  icon={FileText}
                  title="Rapports patients"
                  text='Demandez: "générer un rapport pour le patient nom prénom", puis modifiez et téléchargez le PDF.'
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      <MessagesPanel />
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === "user";
  const isError = message.role === "error";

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="flex items-end gap-2 max-w-[75%]">
          <div className="bg-navin-primary text-white text-sm px-4 py-3 rounded-2xl rounded-br-md shadow-sm whitespace-pre-wrap">
            {message.content}
          </div>

          <div className="w-7 h-7 rounded-full bg-navin-primary/20 flex items-center justify-center flex-shrink-0">
            <User size={14} className="text-navin-primary" />
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex justify-start">
        <div className="flex items-start gap-2 max-w-[75%]">
          <div className="w-7 h-7 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-1">
            <AlertCircle size={14} className="text-red-500" />
          </div>

          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-2xl rounded-bl-md whitespace-pre-wrap">
            {message.content}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div className="flex items-start gap-2 max-w-[80%]">
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-navin-primary to-navin-dark flex items-center justify-center flex-shrink-0 mt-1">
          <Bot size={14} className="text-white" />
        </div>

        <div className="bg-white border border-slate-200 text-slate-800 text-sm px-4 py-3 rounded-2xl rounded-bl-md shadow-sm leading-relaxed whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex justify-start">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-navin-primary to-navin-dark flex items-center justify-center flex-shrink-0">
          <Bot size={14} className="text-white" />
        </div>

        <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-bl-md shadow-sm">
          <div className="flex gap-1 items-center">
            <span
              className="w-2 h-2 bg-navin-primary rounded-full animate-bounce"
              style={{ animationDelay: "0ms" }}
            />
            <span
              className="w-2 h-2 bg-navin-primary rounded-full animate-bounce"
              style={{ animationDelay: "150ms" }}
            />
            <span
              className="w-2 h-2 bg-navin-primary rounded-full animate-bounce"
              style={{ animationDelay: "300ms" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoCard({
  icon: Icon,
  title,
  text,
}: {
  icon: ElementType;
  title: string;
  text: string;
}) {
  return (
    <div className="flex gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
      <Icon size={14} className="text-navin-primary flex-shrink-0 mt-0.5" />

      <div>
        <p className="font-medium text-slate-700 mb-0.5">{title}</p>
        <p className="text-slate-500">{text}</p>
      </div>
    </div>
  );
}