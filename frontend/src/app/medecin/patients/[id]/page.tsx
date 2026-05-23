"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";

import docteurService from "@/services/docteurService";
import documentService from "@/services/documentService";
import api from "@/lib/api";

import type {
  DoctorProfile,
  Ordonnance,
  PatientDetail,
  PatientDocument,
} from "@/types/patient";

import {
  buildDoctorProfile,
  calculateAge,
  mergeDefinedDoctorProfile,
} from "@/utils/patient";

import { downloadOrdonnanceAsPdf } from "@/lib/ordonnancePdf";

import AddDocPanel from "@/components/patient/AddDocPanel";
import AddOrdonnancePanel from "@/components/patient/AddOrdonnancePanel";
import PatientHero from "@/components/patient/PatientHero";
import PatientInfoCards from "@/components/patient/PatientInfoCards";
import PatientAIAnalysis from "@/components/patient/PatientAIAnalysis";
import OrdonnancesSection from "@/components/patient/OrdonnancesSection";
import DocumentsSection from "@/components/patient/DocumentsSection";
import PatientReportsSection, {
  type MedicalReportDraft,
} from "@/components/patient/PatientReportsSection";
import { downloadMedicalReportAsPdf } from "@/lib/medicalReportPdf";

export default function PatientProfilPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const router = useRouter();

  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [ordonnances, setOrdonnances] = useState<Ordonnance[]>([]);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(
    null
  );

  const [loading, setLoading] = useState(true);
  const [showAddDoc, setShowAddDoc] = useState(false);
  const [showAddOrdonnance, setShowAddOrdonnance] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [reports, setReports] = useState<MedicalReportDraft[]>([]);
  const [reportLoading, setReportLoading] = useState(false);

  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setLoading(true);

      try {
        const [meResponse, patientData, docsData, ordonnancesResponse] =
          await Promise.all([
            api.get("/auth/me").catch(() => null),
            docteurService.getPatient(id),
            documentService.getDocumentsPatient(id),
            api.get(`/medecins/patients/${id}/ordonnances`).catch(() => ({
              data: [],
            })),
          ]);

        const me = meResponse?.data;

        let profile = me ? buildDoctorProfile(me) : {};

        const currentDoctorId =
          me?.user_id ||
          me?.id ||
          me?.docteur_id ||
          me?.docteur?.id ||
          me?.utilisateur?.id;

        if (currentDoctorId) {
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
        }

        setDoctorId(currentDoctorId || null);
        setDoctorProfile(profile);
        setPatient(patientData);
        setDocuments(docsData);

        const loadedOrdonnances = Array.isArray(ordonnancesResponse.data)
          ? ordonnancesResponse.data
          : ordonnancesResponse.data?.ordonnances || [];

        setOrdonnances(loadedOrdonnances);

        const savedReports = localStorage.getItem(`navinmed_reports_${id}`);
        if (savedReports) {
          try {
            setReports(JSON.parse(savedReports));
          } catch {
            setReports([]);
          }
        }
      } catch (err) {
        console.error("Erreur chargement patient:", err);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id]);

  const handleDeleteDoc = async (docId: string) => {
    if (!confirm("Supprimer ce document ?")) return;

    try {
      await documentService.deleteDocument(docId);
      setDocuments((prev) => prev.filter((document) => document.id !== docId));
    } catch (err) {
      console.error(err);
      alert("Erreur pendant la suppression du document.");
    }
  };

  const handleDeleteOrdonnance = async (ordonnanceId: string) => {
    if (!doctorId) {
      alert("Impossible de trouver le médecin connecté.");
      return;
    }

    if (!confirm("Supprimer cette ordonnance ?")) return;

    try {
      await api.delete(`/medecins/${doctorId}/ordonnances/${ordonnanceId}`);
      setOrdonnances((prev) =>
        prev.filter((ordonnance) => ordonnance.id !== ordonnanceId)
      );
    } catch (err) {
      console.error(err);
      alert("Erreur pendant la suppression de l'ordonnance.");
    }
  };

  const analyzePatientWithAI = async () => {
    if (!patient) return;

    setAiLoading(true);
    setAiError(null);

    try {
      const response = await api.post("/ai/patient-chat", {
        patient_id: patient.id,
        query:
          "Résume le dossier médical de ce patient à partir de ses documents OCR. Mets en évidence les informations importantes, les alertes, les traitements et les éléments à compléter.",
        language: "fr",
        max_documents: 8,
      });

      setAiSummary(response.data?.answer || "Aucune réponse IA reçue.");
    } catch (err: any) {
      setAiError(
        err?.response?.data?.detail ||
          "Impossible d'analyser le dossier avec l'IA."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleDownloadOrdonnancePdf = async (ordonnance: Ordonnance) => {
    if (!patient) return;

    await downloadOrdonnanceAsPdf({
      ordonnance,
      patient,
      doctorProfile,
    });
  };

  const saveReports = (nextReports: MedicalReportDraft[]) => {
    setReports(nextReports);
    localStorage.setItem(`navinmed_reports_${id}`, JSON.stringify(nextReports));
  };

  const getPatientFullName = () => {
    if (!patient) return "patient";
    return `${patient.prenom || ""} ${patient.nom || ""}`.trim() || "patient";
  };

  const buildOrdonnanceSummary = () => {
    if (!ordonnances.length) return "Aucune ordonnance enregistrée.";

    return ordonnances
      .map((ordonnance, index) => {
        const lignes = ordonnance.lignes || [];
        const meds = lignes.length
          ? lignes
              .map((ligne: any) => {
                const name = ligne.medicament || ligne.nom || "Médicament";
                const dosage = ligne.dosage ? ` — ${ligne.dosage}` : "";
                const duree = ligne.duree ? ` — ${ligne.duree} jour(s)` : "";
                return `• ${name}${dosage}${duree}`;
              })
              .join("\n")
          : "• Aucun médicament renseigné";

        return `Ordonnance ${index + 1}:\n${meds}`;
      })
      .join("\n\n");
  };

  const buildDocumentsSummary = () => {
    if (!documents.length) return "Aucun document médical enregistré.";

    return documents
      .map((document, index) => {
        const title =
          (document as any).nom ||
          (document as any).titre ||
          (document as any).filename ||
          `Document ${index + 1}`;
        const ocr =
          (document as any).contenu ||
          (document as any).ocr_text ||
          (document as any).texte ||
          "OCR non disponible";
        return `${title}: ${String(ocr).slice(0, 800)}`;
      })
      .join("\n\n");
  };

  const generateMedicalReport = async () => {
    if (!patient) return;

    setReportLoading(true);

    const patientName = getPatientFullName();
    const documentsSummary = buildDocumentsSummary();
    const ordonnanceSummary = buildOrdonnanceSummary();

    let aiDraft = "";

    try {
      const response = await api.post("/ai/patient-chat", {
        patient_id: patient.id,
        query:
          "Génère un brouillon de rapport de consultation médicale structuré en français pour ce patient. " +
          "Utilise uniquement les données disponibles dans le dossier et indique Non renseigné pour les éléments manquants. " +
          "Sections attendues: motif de consultation, contexte clinique, diagnostic principal, diagnostics secondaires, symptômes et observations, antécédents pertinents, examen clinique, documents analysés, conclusion, recommandations.",
        language: "fr",
        max_documents: 8,
      });

      aiDraft = response.data?.answer || "";
    } catch (error) {
      console.warn("Rapport IA indisponible, génération locale du brouillon.", error);
    }

    const newReport: MedicalReportDraft = {
      id: crypto.randomUUID(),
      title: `Rapport médical - ${patientName}`,
      status: "BROUILLON",
      createdAt: new Date().toISOString(),
      validatedAt: null,
      content: {
        motif: "Synthèse médicale du dossier patient.",
        contexte_clinique: [
          `Patient: ${patientName}`,
          patient.date_naissance ? `Date de naissance: ${patient.date_naissance}` : "Date de naissance: Non renseignée",
          patient.sexe ? `Sexe: ${patient.sexe}` : "Sexe: Non renseigné",
          patient.groupe_sanguin ? `Groupe sanguin: ${patient.groupe_sanguin}` : "Groupe sanguin: Non renseigné",
          (patient as any).allergies ? `Allergies: ${(patient as any).allergies}` : "Allergies: Non renseigné",
        ].join("\n"),
        diagnostic_principal: "À déterminer. Vérification médicale requise.",
        diagnostics_secondaires: "Non renseigné.",
        symptomes: "Non renseigné. À vérifier et compléter par le médecin.",
        antecedents:
          (patient as any).antecedents_medicaux ||
          (patient as any).antecedents ||
          "Non renseigné. À vérifier et compléter par le médecin.",
        examen: "Non renseigné. À compléter après examen clinique.",
        documents_analyses: aiDraft || documentsSummary,
        ordonnances: ordonnanceSummary,
        conclusion:
          "Conclusion médicale à vérifier et valider par le médecin avant impression.",
        recommandations:
          "Recommandations à compléter par le médecin selon l'examen clinique et les documents disponibles.",
        note_medecin: "",
      },
    };

    saveReports([newReport, ...reports]);
    setReportLoading(false);
  };

  const updateMedicalReport = (updatedReport: MedicalReportDraft) => {
    saveReports(
      reports.map((report) =>
        report.id === updatedReport.id ? updatedReport : report
      )
    );
  };

  const validateMedicalReport = (reportId: string) => {
    saveReports(
      reports.map((report) =>
        report.id === reportId
          ? {
              ...report,
              status: "VALIDE" as const,
              validatedAt: new Date().toISOString(),
            }
          : report
      )
    );
  };

  const deleteMedicalReport = (reportId: string) => {
    if (!confirm("Supprimer ce rapport médical ?")) return;

    saveReports(reports.filter((report) => report.id !== reportId));
  };

  const handleDownloadReportPdf = async (report: MedicalReportDraft) => {
    if (!patient) return;

    if (report.status !== "VALIDE") {
      alert("Veuillez valider le rapport avant de générer le PDF final.");
      return;
    }

    await downloadMedicalReportAsPdf({
      report,
      patient,
      doctorProfile,
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="ml-60 flex-1 flex items-center justify-center">
          <div className="text-slate-400 text-sm animate-pulse">
            Chargement...
          </div>
        </main>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="ml-60 flex-1 flex items-center justify-center">
          <div className="text-red-400 text-sm">Patient introuvable.</div>
        </main>
      </div>
    );
  }

  const age = patient.age || calculateAge(patient.date_naissance || undefined);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />

      <main className="ml-60 flex-1 p-6">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-slate-500 hover:text-navin-primary transition-colors text-sm"
          >
            <ArrowLeft size={16} /> Retour
          </button>

          <NotificationPanel />
        </div>

        <PatientHero
          patient={patient}
          age={age}
          documentsCount={documents.length}
          ordonnancesCount={ordonnances.length}
          onNewConsultation={() =>
            router.push(`/medecin/nouvelleconsultation?patient_id=${patient.id}`)
          }
        />

        <PatientInfoCards
          patient={patient}
          ordonnancesCount={ordonnances.length}
        />

        <PatientAIAnalysis
          aiLoading={aiLoading}
          aiError={aiError}
          aiSummary={aiSummary}
          onAnalyze={analyzePatientWithAI}
        />

        <PatientReportsSection
          reports={reports}
          loading={reportLoading}
          onGenerate={generateMedicalReport}
          onUpdate={updateMedicalReport}
          onValidate={validateMedicalReport}
          onDelete={deleteMedicalReport}
          onDownloadPdf={handleDownloadReportPdf}
        />

        <OrdonnancesSection
          ordonnances={ordonnances}
          onAddClick={() => setShowAddOrdonnance(true)}
          onDelete={handleDeleteOrdonnance}
          onDownloadPdf={handleDownloadOrdonnancePdf}
        />

        <DocumentsSection
          documents={documents}
          onAddClick={() => setShowAddDoc(true)}
          onDelete={handleDeleteDoc}
        />
      </main>

      {showAddDoc && (
        <AddDocPanel
          patientId={id}
          onClose={() => setShowAddDoc(false)}
          onAdd={(doc) => setDocuments((prev) => [...prev, doc])}
        />
      )}

      {showAddOrdonnance && (
        <AddOrdonnancePanel
          patientId={id}
          doctorId={doctorId}
          onClose={() => setShowAddOrdonnance(false)}
          onAdd={(ordonnance) =>
            setOrdonnances((prev) => [ordonnance, ...prev])
          }
        />
      )}

      <MessagesPanel />
    </div>
  );
}