"use client";

import { useState } from "react";
import {
  CheckCircle,
  Download,
  Edit3,
  FileText,
  Loader2,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

export type MedicalReportStatus = "BROUILLON" | "VALIDE";

export type MedicalReportContent = {
  motif: string;
  contexte_clinique: string;
  diagnostic_principal: string;
  diagnostics_secondaires: string;
  symptomes: string;
  antecedents: string;
  examen: string;
  documents_analyses: string;
  ordonnances: string;
  conclusion: string;
  recommandations: string;
  note_medecin: string;
};

export type MedicalReportDraft = {
  id: string;
  title: string;
  status: MedicalReportStatus;
  createdAt: string;
  validatedAt: string | null;
  content: Partial<MedicalReportContent>;
};

type Props = {
  reports: MedicalReportDraft[];
  loading: boolean;
  onGenerate: () => void;
  onUpdate: (report: MedicalReportDraft) => void;
  onValidate: (reportId: string) => void;
  onDelete: (reportId: string) => void;
  onDownloadPdf: (report: MedicalReportDraft) => void;
};

const REPORT_FIELDS: Array<{
  key: keyof MedicalReportContent;
  label: string;
  placeholder: string;
  wide?: boolean;
}> = [
  {
    key: "motif",
    label: "Motif du rapport",
    placeholder: "Ex: Suivi, synthèse du dossier, contrôle, bilan...",
  },
  {
    key: "contexte_clinique",
    label: "Contexte clinique",
    placeholder: "Contexte général, données patient, éléments utiles...",
  },
  {
    key: "diagnostic_principal",
    label: "Diagnostic principal",
    placeholder: "Diagnostic principal à valider par le médecin...",
  },
  {
    key: "diagnostics_secondaires",
    label: "Diagnostics secondaires",
    placeholder: "Un diagnostic par ligne, ou Non renseigné.",
  },
  {
    key: "symptomes",
    label: "Symptômes & observations",
    placeholder: "Symptômes déclarés, observations, constantes...",
    wide: true,
  },
  {
    key: "antecedents",
    label: "Antécédents pertinents",
    placeholder: "Antécédents médicaux, chirurgicaux, familiaux...",
    wide: true,
  },
  {
    key: "examen",
    label: "Examen clinique",
    placeholder: "Examen clinique, observations du médecin...",
    wide: true,
  },
  {
    key: "documents_analyses",
    label: "Documents analysés",
    placeholder: "Documents OCR, analyses, comptes rendus, IRM...",
    wide: true,
  },
  {
    key: "ordonnances",
    label: "Ordonnance / traitements",
    placeholder: "Médicament — dosage — durée. Un traitement par ligne.",
    wide: true,
  },
  {
    key: "conclusion",
    label: "Conclusion médicale",
    placeholder: "Conclusion validée par le médecin...",
    wide: true,
  },
  {
    key: "recommandations",
    label: "Recommandations",
    placeholder: "Conduite à tenir, examens à prévoir, contrôle...",
    wide: true,
  },
  {
    key: "note_medecin",
    label: "Note du médecin",
    placeholder: "Notes complémentaires avant validation...",
    wide: true,
  },
];

function statusBadge(status: MedicalReportStatus) {
  return status === "VALIDE"
    ? "bg-green-50 text-green-700 border-green-200"
    : "bg-orange-50 text-orange-700 border-orange-200";
}

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

function getContentValue(
  content: Partial<MedicalReportContent>,
  key: keyof MedicalReportContent
) {
  return content[key] || "";
}

export default function PatientReportsSection({
  reports,
  loading,
  onGenerate,
  onUpdate,
  onValidate,
  onDelete,
  onDownloadPdf,
}: Props) {
  const [editingReport, setEditingReport] = useState<MedicalReportDraft | null>(
    null
  );

  const [draftContent, setDraftContent] =
    useState<Partial<MedicalReportContent> | null>(null);

  const openEditor = (report: MedicalReportDraft) => {
    setEditingReport(report);
    setDraftContent({ ...report.content });
  };

  const closeEditor = () => {
    setEditingReport(null);
    setDraftContent(null);
  };

  const saveEditor = () => {
    if (!editingReport || !draftContent) return;

    onUpdate({
      ...editingReport,
      content: draftContent,
    });

    closeEditor();
  };

  const updateField = (key: keyof MedicalReportContent, value: string) => {
    setDraftContent((prev) =>
      prev
        ? {
            ...prev,
            [key]: value,
          }
        : prev
    );
  };

  return (
    <>
      <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 mb-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
              <span className="w-1 h-6 bg-navin-primary rounded-full" />
              Rapports médicaux
              <span className="text-sm text-slate-400 font-medium">
                ({reports.length})
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Brouillon IA, vérification manuelle, validation puis impression
              avec signature et cachet.
            </p>
          </div>

          <button
            type="button"
            onClick={onGenerate}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navin-primary text-white text-sm font-semibold hover:opacity-90 transition disabled:opacity-60"
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Sparkles size={16} />
            )}
            {loading ? "Génération..." : "Générer rapport"}
          </button>
        </div>

        {reports.length === 0 ? (
          <div className="border border-dashed border-slate-200 rounded-2xl py-10 text-center">
            <FileText size={34} className="mx-auto text-slate-300 mb-3" />
            <p className="text-sm font-semibold text-slate-500">
              Aucun rapport généré pour ce patient
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Cliquez sur “Générer rapport” pour créer un brouillon vérifiable.
            </p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-4">
            {reports.map((report) => (
              <div
                key={report.id}
                className="rounded-2xl border border-slate-100 bg-slate-50 p-4"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-800">
                      {report.title}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Créé le {formatDate(report.createdAt)}
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full border text-xs font-bold ${statusBadge(
                      report.status
                    )}`}
                  >
                    {report.status === "VALIDE" ? "Validé" : "Brouillon"}
                  </span>
                </div>

                <div className="bg-white border border-slate-100 rounded-xl p-3 max-h-52 overflow-auto text-xs text-slate-600 whitespace-pre-wrap mb-4">
                  <p className="font-bold text-slate-700 mb-1">
                    Diagnostic principal
                  </p>
                  {report.content.diagnostic_principal || "Non renseigné"}

                  <p className="font-bold text-slate-700 mt-3 mb-1">
                    Conclusion
                  </p>
                  {report.content.conclusion || "Non renseigné"}

                  <p className="font-bold text-slate-700 mt-3 mb-1">
                    Recommandations
                  </p>
                  {report.content.recommandations || "Non renseigné"}
                </div>

                <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => openEditor(report)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50 transition"
                  >
                    <Edit3 size={14} />
                    Vérifier
                  </button>

                  <button
                    type="button"
                    onClick={() => onValidate(report.id)}
                    disabled={report.status === "VALIDE"}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-green-200 bg-green-50 text-green-700 text-xs font-semibold hover:bg-green-100 transition disabled:opacity-50"
                  >
                    <CheckCircle size={14} />
                    Valider
                  </button>

                  <button
                    type="button"
                    onClick={() => onDownloadPdf(report)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-navin-primary text-white text-xs font-semibold hover:opacity-90 transition"
                  >
                    <Download size={14} />
                    PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(report.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100 transition"
                  >
                    <Trash2 size={14} />
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {editingReport && draftContent && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 w-full max-w-5xl max-h-[92vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-800">
                  Vérifier le rapport
                </h3>
                <p className="text-xs text-slate-400">
                  Modifiez les champs avant validation finale.
                </p>
              </div>

              <button
                type="button"
                onClick={closeEditor}
                className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-50"
              >
                <X size={17} />
              </button>
            </div>

            <div className="p-6 overflow-auto grid lg:grid-cols-2 gap-4">
              {REPORT_FIELDS.map((field) => (
                <div key={field.key} className={field.wide ? "lg:col-span-2" : ""}>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    {field.label}
                  </label>
                  <textarea
                    value={getContentValue(draftContent, field.key)}
                    onChange={(event) =>
                      updateField(field.key, event.target.value)
                    }
                    placeholder={field.placeholder}
                    className="w-full min-h-[96px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-navin-primary focus:ring-2 focus:ring-navin-primary/10 resize-y"
                  />
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3 justify-end">
              <button
                type="button"
                onClick={closeEditor}
                className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 text-sm font-semibold hover:bg-slate-50"
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={saveEditor}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navin-primary text-white text-sm font-semibold hover:opacity-90"
              >
                <Save size={16} />
                Enregistrer les modifications
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
