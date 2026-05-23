"use client";

import { useState } from "react";
import {
  Stethoscope, Pill, HeartPulse, FileText,
  ChevronDown, ChevronUp, AlertTriangle, CheckCircle2,
} from "lucide-react";
import ReportModal from "@/components/medical/ReportModal";

const DIAGNOSES = [
  { name: "Hypertension essentielle", confidence: 92, severity: "modéré" },
  { name: "Diabète type 2",           confidence: 78, severity: "élevé"  },
  { name: "Syndrome métabolique",     confidence: 65, severity: "modéré" },
];

const INTERACTIONS = [
  { drugs: "Metformine + Alcool",      risk: "danger",  desc: "Risque d'acidose lactique"              },
  { drugs: "Ramipril + AINS",          risk: "warning", desc: "Réduction de l'effet antihypertenseur"  },
  { drugs: "Statine + Pamplemousse",   risk: "warning", desc: "Augmentation des taux plasmatiques"     },
];

const TREATMENTS = [
  { condition: "HTA stade 1",    recommendation: "IEC + mesures hygiéno-diét.", status: "recommandé" },
  { condition: "Diabète type 2", recommendation: "Metformine 500mg × 2/j",      status: "recommandé" },
  { condition: "Dyslipidémie",   recommendation: "Atorvastatine 10mg/j",         status: "à évaluer"  },
];

const PATIENTS = [
  { name: "Mr. Amine",  age: 40, summary: "Suivi HTA — TA stable à 135/85",          date: "04-12-2026" },
  { name: "Mrs. Manel", age: 56, summary: "Diabète déséquilibré — HbA1c 9.2%",       date: "01-09-2026" },
  { name: "Mr. Karim",  age: 45, summary: "Contrôle glycémie — résultats en attente", date: "10-06-2024" },
];

const RISK_STYLES: Record<string, string> = {
  danger:  "bg-red-50 text-red-600 border border-red-200",
  warning: "bg-orange-50 text-orange-600 border border-orange-200",
};

const RISK_ICONS: Record<string, React.ReactNode> = {
  danger:  <AlertTriangle size={13} className="text-red-500 flex-shrink-0"    />,
  warning: <AlertTriangle size={13} className="text-orange-400 flex-shrink-0" />,
};

function Section({ title, icon, children }: {
  title: string; icon: React.ReactNode; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="rounded-xl border border-slate-100 bg-white overflow-hidden shadow-sm">
      <button onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors">
        <div className="flex items-center gap-2">
          <span className="text-navin-primary">{icon}</span>
          <span className="font-bold text-navin-dark text-sm">{title}</span>
        </div>
        {open
          ? <ChevronUp   size={15} className="text-slate-400" />
          : <ChevronDown size={15} className="text-slate-400" />}
      </button>
      {open && <div className="border-t border-slate-100 px-5 py-4">{children}</div>}
    </div>
  );
}

export default function AiSuggestions() {
  const [showReport, setShowReport] = useState(false);

  return (
    <>
      <div className="flex flex-col gap-3">

        {/* Generate report button */}
        <button onClick={() => setShowReport(true)}
          className="btn-navin w-full flex items-center justify-center gap-2 text-sm py-3">
          <FileText size={16} />
          Générer le rapport médical
        </button>

        {/* Suggested Diagnoses */}
        <Section title="Diagnostics suggérés" icon={<Stethoscope size={15} />}>
          <div className="space-y-3">
            {DIAGNOSES.map((d) => (
              <div key={d.name} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-700 truncate">{d.name}</p>
                  <p className="text-xs text-slate-400 capitalize">{d.severity}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-navin-primary"
                      style={{ width: `${d.confidence}%` }} />
                  </div>
                  <span className="text-xs font-bold text-navin-primary w-8 text-right">{d.confidence}%</span>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Drug Interactions */}
        <Section title="Interactions médicamenteuses" icon={<Pill size={15} />}>
          <div className="space-y-2">
            {INTERACTIONS.map((i) => (
              <div key={i.drugs} className={`flex items-start gap-2 px-3 py-2.5 rounded-xl text-xs ${RISK_STYLES[i.risk]}`}>
                {RISK_ICONS[i.risk]}
                <div>
                  <p className="font-bold">{i.drugs}</p>
                  <p className="opacity-80 mt-0.5">{i.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Treatment Recommendations */}
        <Section title="Recommandations de traitement" icon={<HeartPulse size={15} />}>
          <div className="space-y-3">
            {TREATMENTS.map((t) => (
              <div key={t.condition} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-700">{t.condition}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{t.recommendation}</p>
                </div>
                <span className={`text-xs font-semibold px-2 py-1 rounded-lg flex-shrink-0 ${
                  t.status === "recommandé"
                    ? "bg-green-50 text-green-700 border border-green-200"
                    : "bg-orange-50 text-orange-600 border border-orange-200"
                }`}>
                  {t.status === "recommandé" && <CheckCircle2 size={11} className="inline mr-1" />}
                  {t.status}
                </span>
              </div>
            ))}
          </div>
        </Section>

        {/* Recent Patient Summaries */}
        <Section title="Résumés patients récents" icon={<FileText size={15} />}>
          <div className="space-y-3">
            {PATIENTS.map((p) => (
              <div key={p.name} className="flex items-start gap-3 py-2 border-b border-slate-100 last:border-0">
                <div className="w-8 h-8 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-navin-primary">
                    {p.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-slate-700">{p.name}</p>
                    <span className="text-xs text-slate-400">{p.age} ans</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{p.summary}</p>
                  <p className="text-xs text-slate-300 mt-0.5">{p.date}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

      </div>

      {showReport && (
        <ReportModal patientName="Jean Dupont" onClose={() => setShowReport(false)} />
      )}
    </>
  );
}