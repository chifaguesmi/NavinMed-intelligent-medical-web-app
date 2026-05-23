"use client";

import { useState } from "react";
import {
  FileText, X, User, Calendar, ClipboardList,
  Pill, PenLine, Building2, Stethoscope, Download, Loader2
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

const MOCK_REPORTS: Record<string, any> = {
  default: {
    patient: {
      nom: "Jean Dupont", age: "52 ans", sexe: "Masculin",
      groupeSanguin: "A+", dateNaissance: "12/03/1972",
    },
    consultation: {
      date: "11/03/2026", docteur: "Dr. Julien Martin",
      hopital: "Hôpital Santé Avenir",
      motif: "Suivi hypertension artérielle et contrôle glycémique",
      specialite: "Médecine générale",
    },
    diagnostic: {
      principal: "Hypertension essentielle stade 1",
      secondaires: ["Diabète type 2 déséquilibré", "Syndrome métabolique"],
      symptomes: "Céphalées matinales, fatigue chronique, vision floue occasionnelle. TA mesurée à 152/94 mmHg. Glycémie à jeun : 8.4 mmol/L.",
    },
    ordonnance: [
      { medicament: "Ramipril",   dosage: "5mg",   frequence: "1 comprimé/jour le matin",    duree: "3 mois" },
      { medicament: "Metformine", dosage: "500mg", frequence: "2 comprimés/jour aux repas",   duree: "3 mois" },
      { medicament: "Amlodipine", dosage: "5mg",   frequence: "1 comprimé/jour le soir",      duree: "3 mois" },
    ],
    docteur: { nom: "Dr. Julien Martin", rpps: "1234567890", ordre: "Paris" },
  },
};

type Props = {
  patientName: string;
  onClose: () => void;
};

export default function ReportModal({ patientName, onClose }: Props) {
  const [downloading, setDownloading] = useState(false);
  const r = { ...MOCK_REPORTS.default };
  r.patient = { ...r.patient, nom: patientName };

  const handleDownloadPDF = async () => {
    const element = document.getElementById("report-content");
    if (!element) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
      });

      const imgData    = canvas.toDataURL("image/png");
      const pdf        = new jsPDF("p", "mm", "a4");
      const pageWidth  = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth   = pageWidth;
      const imgHeight  = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position   = 0;

      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`rapport-${patientName.replace(/\s+/g, "-").toLowerCase()}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">

        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-navin-light flex items-center justify-center">
              <FileText size={18} className="text-navin-primary" />
            </div>
            <div>
              <h3 className="font-bold text-navin-dark text-sm">Rapport Médical — {patientName}</h3>
              <p className="text-xs text-slate-400">Généré le {r.consultation.date}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleDownloadPDF} disabled={downloading}
              className="btn-navin flex items-center gap-2 text-sm disabled:opacity-60">
              {downloading
                ? <><Loader2 size={14} className="animate-spin" /> Génération...</>
                : <><Download size={14} /> Télécharger PDF</>}
            </button>
            <button onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors">
              <X size={16} className="text-slate-500" />
            </button>
          </div>
        </div>

        {/* Report content — scrollable */}
        <div className="overflow-y-auto flex-1">
          <div id="report-content" className="px-8 py-6 space-y-6 bg-white">

            {/* Title */}
            <div className="text-center border-b border-slate-100 pb-6">
              <div className="flex items-center justify-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg bg-navin-primary flex items-center justify-center">
                  <Stethoscope size={16} className="text-white" />
                </div>
                <span className="text-xl font-bold text-navin-dark">NavinMed</span>
              </div>
              <h2 className="text-lg font-bold text-navin-dark mt-2">Rapport de Consultation Médicale</h2>
              <p className="text-slate-400 text-sm mt-1">{r.consultation.hopital} · {r.consultation.date}</p>
            </div>

            {/* Patient info */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-4 rounded-full bg-navin-primary" />
                <h4 className="font-bold text-navin-dark text-sm flex items-center gap-2">
                  <User size={14} className="text-navin-primary" /> Informations du patient
                </h4>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Nom complet",        value: r.patient.nom           },
                  { label: "Date de naissance",   value: r.patient.dateNaissance },
                  { label: "Âge",                 value: r.patient.age           },
                  { label: "Sexe",                value: r.patient.sexe          },
                  { label: "Groupe sanguin",       value: r.patient.groupeSanguin },
                ].map((item) => (
                  <div key={item.label} className="bg-slate-50 rounded-xl px-4 py-3">
                    <p className="text-xs text-slate-400 font-medium">{item.label}</p>
                    <p className="text-sm font-semibold text-navin-dark mt-0.5">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Consultation details */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-4 rounded-full bg-navin-primary" />
                <h4 className="font-bold text-navin-dark text-sm flex items-center gap-2">
                  <Calendar size={14} className="text-navin-primary" /> Détails de la consultation
                </h4>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Médecin traitant", value: r.consultation.docteur    },
                  { label: "Spécialité",        value: r.consultation.specialite },
                  { label: "Date",              value: r.consultation.date       },
                  { label: "Établissement",     value: r.consultation.hopital    },
                ].map((item) => (
                  <div key={item.label} className="bg-slate-50 rounded-xl px-4 py-3">
                    <p className="text-xs text-slate-400 font-medium">{item.label}</p>
                    <p className="text-sm font-semibold text-navin-dark mt-0.5">{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="bg-slate-50 rounded-xl px-4 py-3 mt-3">
                <p className="text-xs text-slate-400 font-medium">Motif de consultation</p>
                <p className="text-sm font-semibold text-navin-dark mt-0.5">{r.consultation.motif}</p>
              </div>
            </div>

            {/* Diagnosis */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-4 rounded-full bg-navin-primary" />
                <h4 className="font-bold text-navin-dark text-sm flex items-center gap-2">
                  <ClipboardList size={14} className="text-navin-primary" /> Diagnostic & Symptômes
                </h4>
              </div>
              <div className="space-y-3">
                <div className="bg-navin-light rounded-xl px-4 py-3">
                  <p className="text-xs text-navin-primary font-bold uppercase tracking-wide">Diagnostic principal</p>
                  <p className="text-sm font-bold text-navin-dark mt-1">{r.diagnostic.principal}</p>
                </div>
                <div className="bg-slate-50 rounded-xl px-4 py-3">
                  <p className="text-xs text-slate-400 font-medium mb-2">Diagnostics secondaires</p>
                  <div className="flex flex-wrap gap-2">
                    {r.diagnostic.secondaires.map((d: string) => (
                      <span key={d} className="text-xs bg-white border border-slate-200 text-slate-600 px-3 py-1 rounded-full font-medium">
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl px-4 py-3">
                  <p className="text-xs text-slate-400 font-medium mb-1">Symptômes & observations</p>
                  <p className="text-sm text-slate-600 leading-relaxed">{r.diagnostic.symptomes}</p>
                </div>
              </div>
            </div>

            {/* Ordonnance */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-4 rounded-full bg-navin-primary" />
                <h4 className="font-bold text-navin-dark text-sm flex items-center gap-2">
                  <Pill size={14} className="text-navin-primary" /> Ordonnance
                </h4>
              </div>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wide">Médicament</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wide">Dosage</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wide">Fréquence</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wide">Durée</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {r.ordonnance.map((med: any) => (
                      <tr key={med.medicament}>
                        <td className="px-4 py-3 font-semibold text-navin-dark">{med.medicament}</td>
                        <td className="px-4 py-3 text-slate-600">{med.dosage}</td>
                        <td className="px-4 py-3 text-slate-600">{med.frequence}</td>
                        <td className="px-4 py-3 text-slate-500">{med.duree}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Signature */}
            <div className="border-t border-slate-100 pt-6">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs text-slate-400 mb-1">Document généré par NavinMed IA</p>
                  <p className="text-xs text-slate-300">Ce rapport est fourni à titre informatif et doit être validé par le médecin traitant.</p>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-2 mb-3 justify-end">
                    <Building2 size={13} className="text-slate-400" />
                    <p className="text-xs text-slate-400">{r.docteur.ordre} · RPPS: {r.docteur.rpps}</p>
                  </div>
                  <div className="border-t-2 border-navin-dark pt-2 w-48">
                    <div className="flex items-center gap-2 justify-end">
                      <PenLine size={13} className="text-navin-primary" />
                      <p className="text-sm font-bold text-navin-dark">{r.docteur.nom}</p>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 text-right">Signature & Cachet</p>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}