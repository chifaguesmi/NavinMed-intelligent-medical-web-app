"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Stethoscope, Pill, HeartPulse, FileText,
  ChevronDown, ChevronUp, AlertTriangle, CheckCircle2,
  Loader2, RefreshCw,
} from "lucide-react";
import ReportModal from "@/components/medical/ReportModal";
import {
  getRecommendations,
  RecommendationResponse,
  AlertDetail,
  MedicationSuggestion,
} from "@/services/ai.service";
import api from "@/lib/api";

// ---------------------------------------------------------------------------
// Version statique (mock data) — utilisée comme fallback quand aucune donnée
// dynamique n'est disponible.
// ---------------------------------------------------------------------------

const DIAGNOSES = [
  { name: "Hypertension essentielle", confidence: 92, severity: "modéré" },
  { name: "Diabète type 2",           confidence: 78, severity: "élevé"  },
  { name: "Syndrome métabolique",     confidence: 65, severity: "modéré" },
];

const INTERACTIONS = [
  { drugs: "Metformine + Alcool",    risk: "danger",  desc: "Risque d'acidose lactique"             },
  { drugs: "Ramipril + AINS",        risk: "warning", desc: "Réduction de l'effet antihypertenseur" },
  { drugs: "Statine + Pamplemousse", risk: "warning", desc: "Augmentation des taux plasmatiques"    },
];

const TREATMENTS = [
  { condition: "HTA stade 1",    recommendation: "IEC + mesures hygiéno-diét.", status: "recommandé" },
  { condition: "Diabète type 2", recommendation: "Metformine 500mg × 2/j",      status: "recommandé" },
  { condition: "Dyslipidémie",   recommendation: "Atorvastatine 10mg/j",         status: "à évaluer"  },
];

const PATIENTS_STATIC = [
  { name: "Mr. Amine",  age: 40, summary: "Suivi HTA — TA stable à 135/85",          date: "04-12-2026" },
  { name: "Mrs. Manel", age: 56, summary: "Diabète déséquilibré — HbA1c 9.2%",       date: "01-09-2026" },
  { name: "Mr. Karim",  age: 45, summary: "Contrôle glycémie — résultats en attente", date: "10-06-2024" },
];

// ---------------------------------------------------------------------------
// Version dynamique (API) — types et styles
// ---------------------------------------------------------------------------

type RecentPatient = {
  id: string;
  nom: string;
  prenom: string;
  date_naissance?: string;
  antecedents?: string;
};

const RISK_STYLES: Record<string, string> = {
  critical: "bg-red-50 text-red-700 border border-red-200",
  danger:   "bg-red-50 text-red-600 border border-red-200",
  warning:  "bg-orange-50 text-orange-600 border border-orange-200",
  info:     "bg-blue-50 text-blue-600 border border-blue-200",
};

// ---------------------------------------------------------------------------
// Composant partagé Section (collapsible)
// ---------------------------------------------------------------------------

function Section({ title, icon, children }: {
  title: string; icon: React.ReactNode; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="rounded-xl border border-slate-100 bg-white overflow-hidden shadow-sm">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors"
      >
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

// ---------------------------------------------------------------------------
// Composant principal — affiche la version dynamique quand des données API
// sont disponibles, sinon replie sur la version statique (mock).
// ---------------------------------------------------------------------------

export default function AiSuggestions() {
  const [showReport,  setShowReport]  = useState(false);
  const [data,        setData]        = useState<RecommendationResponse | null>(null);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState<string | null>(null);
  const [symptoms,    setSymptoms]    = useState<string>("");
  const [recentPats,  setRecentPats]  = useState<RecentPatient[]>([]);
  const [patientMeds, setPatientMeds] = useState<string[]>([]);

  const ZERO_UUID = "00000000-0000-0000-0000-000000000000";

  const fetchRecommendations = useCallback(async (symptomsText: string, meds: string[]) => {
    if (!symptomsText.trim()) return;

    const patientId      = localStorage.getItem("current_patient_id") || ZERO_UUID;
    const consultationId = localStorage.getItem("current_consultation_id") || ZERO_UUID;
    const docteurId      = localStorage.getItem("docteur_id") || ZERO_UUID;

    if (patientId === ZERO_UUID || docteurId === ZERO_UUID) {
      setError("Veuillez sélectionner un patient et une consultation pour obtenir des recommandations IA.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await getRecommendations({
        patient_id:      patientId,
        consultation_id: consultationId,
        docteur_id:      docteurId,
        symptoms:        symptomsText,
        current_meds:    meds,
      });
      setData(result);
    } catch (err: unknown) {
      setError((err as Error).message || "Erreur lors de la recommandation IA");
    } finally {
      setLoading(false);
    }
  }, []);

  // Charge les 3 patients récents du médecin depuis l'API
  useEffect(() => {
    const docteurId = localStorage.getItem("docteur_id");
    if (!docteurId) return;
    api
      .get(`/patients/medecin/${docteurId}`, { params: { skip: 0, limit: 3 } })
      .then((res) => setRecentPats(res.data?.slice(0, 3) || []))
      .catch(() => {});
  }, []);

  // Charge les médicaments du patient puis déclenche le premier appel IA
  useEffect(() => {
    const patientId = localStorage.getItem("current_patient_id");
    const docteurId = localStorage.getItem("docteur_id");
    if (!patientId || !docteurId) return;

    const defaultSymptoms = "Analyse générale du dossier patient et suggestions de traitement";
    setSymptoms(defaultSymptoms);

    api
      .get(`/patients/${patientId}`)
      .then((res) => {
        const meds: string[] = res.data?.current_medications ?? [];
        setPatientMeds(meds);
        fetchRecommendations(defaultSymptoms, meds);
      })
      .catch(() => fetchRecommendations(defaultSymptoms, []));
  }, [fetchRecommendations]);

  // Écoute les événements émis par AiChat / quick-actions
  useEffect(() => {
    const handler = (e: CustomEvent) => {
      const text = e.detail as string;
      setSymptoms(text);
      fetchRecommendations(text, patientMeds);
    };
    window.addEventListener("ai-quick-action",    handler as EventListener);
    window.addEventListener("ai-symptoms-update", handler as EventListener);
    return () => {
      window.removeEventListener("ai-quick-action",    handler as EventListener);
      window.removeEventListener("ai-symptoms-update", handler as EventListener);
    };
  }, [fetchRecommendations, patientMeds]);

  // Nom du patient pour la modal rapport
  const reportPatientName = recentPats[0]
    ? `${recentPats[0].prenom} ${recentPats[0].nom}`
    : "Jean Dupont"; // fallback statique

  return (
    <>
      <div className="flex flex-col gap-3">

        {/* Bouton générer rapport */}
        <button
          onClick={() => setShowReport(true)}
          className="btn-navin w-full flex items-center justify-center gap-2 text-sm py-3"
        >
          <FileText size={16} />
          Générer le rapport médical
        </button>

        {/* ----------------------------------------------------------------
            VERSION DYNAMIQUE — visible quand l'API a répondu ou est en cours
        ---------------------------------------------------------------- */}

        {/* Chargement */}
        {loading && (
          <div className="flex items-center justify-center gap-2 py-8 text-navin-primary">
            <Loader2 size={20} className="animate-spin" />
            <span className="text-sm">Analyse IA en cours...</span>
          </div>
        )}

        {/* Erreur */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-2">
            <AlertTriangle size={15} className="text-red-500 flex-shrink-0" />
            <p className="text-xs text-red-600">{error}</p>
          </div>
        )}

        {/* Données dynamiques disponibles */}
        {data && !loading && (
          <>
            {/* Bannière prescription sûre / risquée */}
            <div className={`rounded-xl px-4 py-3 flex items-center gap-2 ${
              data.safe_to_prescribe
                ? "bg-green-50 border border-green-200"
                : "bg-red-50 border border-red-200"
            }`}>
              {data.safe_to_prescribe
                ? <CheckCircle2 size={15} className="text-green-600 flex-shrink-0" />
                : <AlertTriangle size={15} className="text-red-500 flex-shrink-0" />}
              <p className="text-xs font-medium text-slate-700">{data.summary}</p>
            </div>

            {/* Alertes / Interactions (dynamiques) */}
            {data.alerts.length > 0 && (
              <Section title="Interactions médicamenteuses" icon={<Pill size={15} />}>
                <div className="space-y-2">
                  {data.alerts.map((alert: AlertDetail, i) => (
                    <div
                      key={i}
                      className={`flex items-start gap-2 px-3 py-2.5 rounded-xl text-xs ${RISK_STYLES[alert.severity]}`}
                    >
                      <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">{alert.message}</p>
                        {alert.alternative && (
                          <p className="mt-1 opacity-80">→ {alert.alternative}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Recommandations de traitement (dynamiques) */}
            {data.suggestions.length > 0 && (
              <Section title="Recommandations de traitement" icon={<HeartPulse size={15} />}>
                <div className="space-y-3">
                  {data.suggestions.map((s: MedicationSuggestion, i) => (
                    <div key={i} className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-700">{s.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {s.dosage}{s.frequency ? ` · ${s.frequency}` : ""}
                        </p>
                      </div>
                      <span className={`text-xs font-semibold px-2 py-1 rounded-lg flex-shrink-0 flex items-center gap-1 ${
                        s.confidence_score > 0.7
                          ? "bg-green-50 text-green-700 border border-green-200"
                          : "bg-orange-50 text-orange-600 border border-orange-200"
                      }`}>
                        {s.confidence_score > 0.7 && <CheckCircle2 size={11} />}
                        {s.confidence_score > 0.7 ? "recommandé" : "à évaluer"}
                      </span>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Bouton actualiser */}
            <button
              onClick={() => fetchRecommendations(symptoms, patientMeds)}
              className="flex items-center justify-center gap-2 text-xs text-slate-400 hover:text-navin-primary py-2 transition-colors"
            >
              <RefreshCw size={12} />
              Actualiser les recommandations
            </button>
          </>
        )}

        {/* ----------------------------------------------------------------
            VERSION STATIQUE (mock) — visible quand aucune donnée dynamique
            n'est disponible et qu'il n'y a pas d'erreur ni de chargement.
        ---------------------------------------------------------------- */}

        {!loading && !data && !error && (
          <>
            {/* Message d'invitation */}
            <div className="text-center py-6 text-slate-400">
              <Stethoscope size={32} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">Posez une question ou utilisez</p>
              <p className="text-sm">un accès rapide pour obtenir</p>
              <p className="text-sm font-medium text-navin-primary mt-1">des recommandations IA</p>
            </div>

            {/* Diagnostics suggérés (statiques) */}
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
                        <div
                          className="h-full rounded-full bg-navin-primary"
                          style={{ width: `${d.confidence}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-navin-primary w-8 text-right">
                        {d.confidence}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            {/* Interactions médicamenteuses (statiques) */}
            <Section title="Interactions médicamenteuses" icon={<Pill size={15} />}>
              <div className="space-y-2">
                {INTERACTIONS.map((i) => (
                  <div
                    key={i.drugs}
                    className={`flex items-start gap-2 px-3 py-2.5 rounded-xl text-xs ${
                      i.risk === "danger"
                        ? "bg-red-50 text-red-600 border border-red-200"
                        : "bg-orange-50 text-orange-600 border border-orange-200"
                    }`}
                  >
                    <AlertTriangle
                      size={13}
                      className={`flex-shrink-0 ${i.risk === "danger" ? "text-red-500" : "text-orange-400"}`}
                    />
                    <div>
                      <p className="font-bold">{i.drugs}</p>
                      <p className="opacity-80 mt-0.5">{i.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            {/* Recommandations de traitement (statiques) */}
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
          </>
        )}

        {/* ----------------------------------------------------------------
            Résumés patients récents — dynamiques si l'API a répondu,
            sinon données statiques.
        ---------------------------------------------------------------- */}

        {recentPats.length > 0 ? (
          <Section title="Résumés patients récents" icon={<FileText size={15} />}>
            <div className="space-y-3">
              {recentPats.map((p: RecentPatient) => {
                const initials = `${p.prenom?.[0] ?? ""}${p.nom?.[0] ?? ""}`.toUpperCase();
                const age = p.date_naissance
                  ? new Date().getFullYear() - new Date(p.date_naissance).getFullYear()
                  : null;
                return (
                  <div
                    key={p.id}
                    className="flex items-start gap-3 py-2 border-b border-slate-100 last:border-0"
                  >
                    <div className="w-8 h-8 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-navin-primary">{initials}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-slate-700">
                          {p.prenom} {p.nom}
                        </p>
                        {age && <span className="text-xs text-slate-400">{age} ans</span>}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {p.antecedents || "Aucun antécédent renseigné"}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>
        ) : (
          <Section title="Résumés patients récents" icon={<FileText size={15} />}>
            <div className="space-y-3">
              {PATIENTS_STATIC.map((p) => (
                <div
                  key={p.name}
                  className="flex items-start gap-3 py-2 border-b border-slate-100 last:border-0"
                >
                  <div className="w-8 h-8 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                    <span className="text-xs font-bold text-navin-primary">
                      {p.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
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
        )}

      </div>

      {showReport && (
        <ReportModal
          patientName={reportPatientName}
          onClose={() => setShowReport(false)}
        />
      )}
    </>
  );
}
