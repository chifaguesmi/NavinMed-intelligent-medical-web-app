"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import {
  Pill, Plus, Trash2, Printer, Save,
  AlertTriangle, CheckCircle2, Sparkles,
  Loader2, X, ChevronRight,
} from "lucide-react";
import { getRecommendations } from "@/services/ai.service";
import api from "@/lib/api";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type MedLine = {
  id: string;
  medicament: string;
  dosage: string;
  frequence: string;
  duree: string;
  note: string;
};

type AlertInfo = {
  severity: "info" | "warning" | "danger" | "critical";
  type: string;
  message: string;
  alternative: string | null;
  med: string;
};

type Suggestion = {
  name: string;
  generic_name: string;
  dosage: string | null;
  frequency: string | null;
  duration_days: number | null;
  justification: string;
  confidence_score: number;
  priority: string | null;
  priority_label: string | null;
};

// ---------------------------------------------------------------------------
// Styles constants
// ---------------------------------------------------------------------------

const SEVERITY_STYLES: Record<string, string> = {
  critical: "bg-red-100 border-red-400 text-red-900",
  danger:   "bg-red-50 border-red-300 text-red-800",
  warning:  "bg-orange-50 border-orange-300 text-orange-800",
  info:     "bg-blue-50 border-blue-200 text-blue-700",
};

const SEVERITY_ICONS: Record<string, string> = {
  critical: "🔴",
  danger:   "🔴",
  warning:  "⚠️",
  info:     "ℹ️",
};

const PRIORITY_STYLES: Record<string, string> = {
  first_line:  "bg-green-100 text-green-800 border border-green-300",
  second_line: "bg-blue-100 text-blue-800 border border-blue-300",
  alternative: "bg-orange-100 text-orange-800 border border-orange-300",
  combination: "bg-purple-100 text-purple-800 border border-purple-300",
};

const PRIORITY_ICONS: Record<string, string> = {
  first_line:  "⭐",
  second_line: "2️⃣",
  alternative: "🔄",
  combination: "➕",
};

const ALERT_TYPE_LABELS: Record<string, string> = {
  hors_sujet:  "Médicament hors sujet clinique",
  allergie:    "Allergie détectée",
  interaction: "Interaction médicamenteuse",
  banned:      "Molécule interdite",
  recall:      "Rappel de sécurité",
  dosage:      "Problème de dosage",
  info:        "Information",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function emptyLine(): MedLine {
  return {
    id: crypto.randomUUID(),
    medicament: "",
    dosage: "",
    frequence: "",
    duree: "",
    note: "",
  };
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function OrdonnancePage() {
  const params = useSearchParams();
  const router = useRouter();

  const getLS   = (key: string, fallback = "") =>
    typeof window !== "undefined" ? (localStorage.getItem(key) ?? fallback) : fallback;
  const getUser = () =>
    typeof window !== "undefined"
      ? JSON.parse(localStorage.getItem("user") || "{}")
      : {};

  const patientId  = params.get("patient_id")     || getLS("current_patient_id");
  const patientNom = params.get("patient_nom")     || getLS("current_patient_nom", "Patient");
  const docteurId  = params.get("docteur_id")      || getLS("docteur_id") || getUser().user_id || "";
  const consultId  = params.get("consultation_id") || getLS("current_consultation_id");

  const [lines,           setLines]           = useState<MedLine[]>([emptyLine()]);
  const [alerts,          setAlerts]          = useState<AlertInfo[]>([]);
  const [suggestions,     setSuggestions]     = useState<Suggestion[]>([]);
  const [aiMode,          setAiMode]          = useState(false);
  const [aiLoading,       setAiLoading]       = useState(false);
  const [saving,          setSaving]          = useState(false);
  const [saved,           setSaved]           = useState(false);
  const [saveError,       setSaveError]       = useState<string | null>(null);
  const [symptoms,        setSymptoms]        = useState("");
  const [motif,           setMotif]           = useState("");
  const [note,            setNote]            = useState("");
  const [allergies,       setAllergies]       = useState("");
  const [loadingExisting, setLoadingExisting] = useState(false);

  const debounceRef = useRef<NodeJS.Timeout | undefined>(undefined);

  // Charge le contexte de consultation + ordonnances existantes
  useEffect(() => {
    setMotif(localStorage.getItem("current_motif") || "");
    setNote(localStorage.getItem("current_note")   || "");
    setAllergies(localStorage.getItem("current_allergies") || "");

    if (patientId && patientId !== "00000000-0000-0000-0000-000000000000") {
      setLoadingExisting(true);
      api
        .get(`/medecins/patients/${patientId}/ordonnances`)
        .then((res) => {
          const ords: any[] = res.data || [];
          if (ords.length > 0) {
            const allLines: MedLine[] = [];
            for (const ord of ords) {
              const lignes: any[] = ord.lignes?.length ? ord.lignes : (ord.medicament ? [ord] : []);
              for (const l of lignes) {
                allLines.push({
                  id:         l.id || crypto.randomUUID(),
                  medicament: l.medicament || "",
                  dosage:     l.dosage     || "",
                  frequence:  l.frequence  || "",
                  duree:      l.duree ? `${l.duree} jours` : "",
                  note:       "",
                });
              }
            }
            if (allLines.length > 0) setLines(allLines);
          }
        })
        .catch((err) => {
          console.error("[Ordonnance] Erreur chargement ordonnances:", {
            status: err.response?.status,
            message: err.message,
            endpoint: `/medecins/patients/${patientId}/ordonnances`,
          });
        })
        .finally(() => setLoadingExisting(false));
    }
  }, [consultId]);

  // Vérifie les allergies du patient contre le médicament
  const checkAllergies = (medName: string): AlertInfo | null => {
    if (!allergies.trim()) return null;

    const allergyList = allergies
      .split(/[,;\n]/)
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean);

    const medLower = medName.toLowerCase();

    for (const allergen of allergyList) {
      // Vérifications multiples: correspondance exacte, partielle, etc.
      if (
        medLower === allergen ||
        medLower.includes(allergen) ||
        allergen.includes(medLower.split(" ")[0]) // Premier mot du médicament
      ) {
        return {
          severity: "critical",
          type: "allergie",
          message: `⚠️ ALLERGIE DÉTECTÉE: Le patient est allergique à "${allergen}" et ce médicament contient cette substance!`,
          alternative: null,
          med: medName,
        };
      }
    }
    return null;
  };

  // Vérifie un médicament tapé — analyse IA avec debounce 800 ms
  const checkMedication = async (medName: string, lineId: string) => {
    if (!medName.trim()) return;
    setAiLoading(true);
    try {
      // Vérifier d'abord les allergies
      const allergyAlert = checkAllergies(medName);
      if (allergyAlert) {
        setAlerts([allergyAlert]);
        setSuggestions([]);
        setAiLoading(false);
        return;
      }

      const currentMeds = lines
        .filter((l) => l.id !== lineId && l.medicament)
        .map((l) => l.medicament);
      const savedMotif = localStorage.getItem("current_motif") || "";

      const result = await getRecommendations({
        patient_id:      patientId || "00000000-0000-0000-0000-000000000000",
        consultation_id: consultId || "00000000-0000-0000-0000-000000000000",
        docteur_id:      docteurId || "00000000-0000-0000-0000-000000000000",
        symptoms: `Motif de consultation : ${savedMotif}. Le médecin veut prescrire "${medName}". Vérifie si ce médicament est adapté au motif de consultation et sûr pour ce patient.`,
        current_meds: [...currentMeds, medName],
      });

      setAlerts(
        result.alerts.map((a) => ({
          severity:    a.severity,
          type:        a.type,
          message:     a.message,
          alternative: a.alternative,
          med:         medName,
        }))
      );
      setSuggestions(result.suggestions);
    } catch (err: any) {
      console.error("[Ordonnance] Erreur checkMedication:", {
        message: err.message,
        status: err.response?.status,
        data: err.response?.data,
      });
    } finally {
      setAiLoading(false);
    }
  };

  // Génère des suggestions depuis un texte de symptômes
  const fetchSuggestionsBySymptoms = async (symptomsText: string) => {
    if (!symptomsText.trim()) return;
    setAiLoading(true);
    try {
      const currentMeds = lines
        .filter((l) => l.medicament.trim())
        .map((l) => l.medicament);

      const result = await getRecommendations({
        patient_id:      patientId || "00000000-0000-0000-0000-000000000000",
        consultation_id: consultId || "00000000-0000-0000-0000-000000000000",
        docteur_id:      docteurId || "00000000-0000-0000-0000-000000000000",
        symptoms:        symptomsText,
        current_meds:    currentMeds,
      });

      setSuggestions(result.suggestions);
      setAlerts(
        result.alerts.map((a) => ({
          severity:    a.severity,
          type:        a.type,
          message:     a.message,
          alternative: a.alternative,
          med:         "",
        }))
      );
    } catch (err) {
      console.error(err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleMedChange = (id: string, field: keyof MedLine, value: string) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, [field]: value } : l)));

    if (field === "medicament" && aiMode && value.length > 2) {
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => checkMedication(value, id), 800);
    }
  };

  const addLine    = () => setLines((prev) => [...prev, emptyLine()]);
  const removeLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
    setAlerts([]);
    setSuggestions([]);
  };

  const applySuggestion = (s: Suggestion) => {
    // Vérifier les allergies d'abord
    const allergyAlert = checkAllergies(s.name);
    if (allergyAlert) {
      setAlerts([allergyAlert]);
      return;
    }

    const emptyIdx = lines.findIndex((l) => !l.medicament);
    const newLine: MedLine = {
      id:         emptyIdx >= 0 ? lines[emptyIdx].id : crypto.randomUUID(),
      medicament: s.name,
      dosage:     s.dosage    || "",
      frequence:  s.frequency || "",
      duree:      s.duration_days ? `${s.duration_days} jours` : "",
      note:       s.justification,
    };
    if (emptyIdx >= 0) {
      setLines((prev) => prev.map((l, i) => (i === emptyIdx ? newLine : l)));
    } else {
      setLines((prev) => [...prev, newLine]);
    }
    setAlerts([]);
  };

  const logAuditDecision = async (
    alertList: AlertInfo[],
    decision: "accepted" | "overridden",
    auditNote?: string
  ) => {
    try {
      for (const alert of alertList) {
        await api.post("/ai/audit-log", {
          patient_id:      patientId || null,
          docteur_id:      docteurId || null,
          consultation_id: consultId || null,
          alert_type:      alert.type,
          alert_severity:  alert.severity,
          alert_message:   alert.message,
          doctor_decision: decision,
          doctor_note:     auditNote || null,
        });
      }
    } catch (err) {
      console.error("[Audit Log]", err);
    }
  };

  const handleSave = async () => {
    const validLines = lines.filter((l) => l.medicament.trim());
    if (validLines.length === 0) return;

    if (!docteurId) {
      setSaveError("Identifiant médecin manquant. Veuillez vous reconnecter.");
      return;
    }
    if (!patientId) {
      setSaveError("Identifiant patient manquant. Revenez à la consultation.");
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      await api.post(`/medecins/${docteurId}/ordonnances`, {
        consultation_id: consultId || null,
        patient_id:      patientId,
        notes:           note || null,
        lignes: validLines.map((line) => ({
          medicament: line.medicament,
          dosage:     line.dosage    || null,
          frequence:  line.frequence || null,
          duree:      parseInt(line.duree) || null,
        })),
      });

      if (aiMode && alerts.length > 0) {
        await logAuditDecision(alerts, "accepted", "Ordonnance enregistrée avec alertes mineures");
      }

      setSaved(true);
      setAlerts([]);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: unknown) {
      const e = err as any;
      const detail = e?.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail.map((d: any) => d.msg).join(", ")
        : detail || e?.message || "Erreur lors de l'enregistrement";
      setSaveError(msg);
      console.error("[Ordonnance] Erreur sauvegarde:", err);
    } finally {
      setSaving(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />

      <main className="ml-60 flex-1 flex flex-col">

        {/* Header */}
        <div className="bg-gradient-to-r from-navin-dark to-navin-primary px-8 py-5 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 text-white/60 text-xs mb-1">
                <span>Consultations</span>
                <ChevronRight size={12} />
                <span>Ordonnance</span>
              </div>
              <h1 className="text-xl font-bold text-white">Ordonnance — {patientNom}</h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  const newMode = !aiMode;
                  setAiMode(newMode);
                  if (newMode && suggestions.length === 0) {
                    const context = [
                      localStorage.getItem("current_motif") || "",
                      localStorage.getItem("current_note")  || "",
                    ]
                      .filter(Boolean)
                      .join(". ");
                    if (context.trim()) {
                      setSymptoms(context);
                      fetchSuggestionsBySymptoms(context);
                    }
                  }
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                  aiMode
                    ? "bg-white text-navin-primary"
                    : "bg-white/20 text-white/70 hover:bg-white/30"
                }`}
              >
                <Sparkles size={13} />
                Mode IA {aiMode ? "activé" : "désactivé"}
              </button>
              <NotificationPanel />
            </div>
          </div>
        </div>

        {/* Contexte consultation */}
        {(motif || note || allergies) && (
          <div className="mx-6 mt-4 bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Contexte de la consultation
            </p>
            {motif && (
              <div className="flex gap-2 mb-1">
                <span className="text-xs text-slate-400 w-14 flex-shrink-0">Motif :</span>
                <span className="text-xs text-slate-700 font-medium">{motif}</span>
              </div>
            )}
            {note && (
              <div className="flex gap-2 mb-1">
                <span className="text-xs text-slate-400 w-14 flex-shrink-0">Notes :</span>
                <span className="text-xs text-slate-600">{note}</span>
              </div>
            )}
            {allergies && (
              <div className="flex gap-2 p-2.5 bg-red-50 rounded-lg border border-red-200 mt-2">
                <span className="text-lg flex-shrink-0">⚠️</span>
                <div className="flex-1">
                  <p className="text-xs font-bold text-red-900 uppercase mb-0.5">Allergies détectées</p>
                  <p className="text-xs text-red-800">{allergies}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {loadingExisting && (
          <div className="flex items-center gap-2 mx-6 mt-3 text-slate-400 text-xs">
            <Loader2 size={12} className="animate-spin" />
            Chargement des ordonnances existantes...
          </div>
        )}

        {/* Body */}
        <div className="flex flex-1 overflow-hidden">

          {/* Zone ordonnance principale */}
          <div className="flex-1 p-6 overflow-y-auto">

            {/* Alertes IA */}
            {alerts.length > 0 && (
              <div className="mb-4 space-y-2">
                {alerts.map((alert, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-3 p-4 rounded-xl border ${SEVERITY_STYLES[alert.severity]}`}
                  >
                    <span className="text-lg flex-shrink-0">{SEVERITY_ICONS[alert.severity]}</span>
                    <div className="flex-1">
                      <p className="font-bold text-xs uppercase tracking-wide mb-1">
                        {ALERT_TYPE_LABELS[alert.type] || alert.type}
                      </p>
                      <p className="text-sm">{alert.message}</p>
                      {alert.alternative && (
                        <p className="mt-1.5 text-xs font-semibold">
                          ✅ Alternative recommandée : {alert.alternative}
                        </p>
                      )}
                    </div>
                    <button onClick={() => setAlerts((prev) => prev.filter((_, j) => j !== i))}>
                      <X size={14} className="opacity-50 hover:opacity-100" />
                    </button>
                  </div>
                ))}

                {alerts.some(
                  (a) => a.severity === "danger" || a.severity === "critical"
                ) && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 flex items-center gap-3">
                    <AlertTriangle size={16} className="text-yellow-600 flex-shrink-0" />
                    <p className="text-xs text-yellow-800 flex-1">
                      Des alertes importantes ont été détectées. En continuant, vous confirmez avoir évalué les risques.
                    </p>
                    <button
                      onClick={async () => {
                        await logAuditDecision(
                          alerts,
                          "overridden",
                          "Médecin a confirmé malgré l'alerte"
                        );
                        setAlerts([]);
                      }}
                      className="text-xs font-semibold text-yellow-800 bg-yellow-200 hover:bg-yellow-300 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Je confirme et continue
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Card ordonnance imprimable */}
            <div
              id="ordonnance-print"
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6"
            >
              <div className="border-b border-slate-100 pb-4 mb-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-lg font-bold text-navin-dark">ORDONNANCE MÉDICALE</h2>
                    <p className="text-sm text-slate-500 mt-0.5">
                      NavinMed ·{" "}
                      {new Date().toLocaleDateString("fr-FR", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-navin-dark">Patient</p>
                    <p className="text-sm text-slate-600">{patientNom}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {lines.map((line, idx) => (
                  <div
                    key={line.id}
                    className="grid grid-cols-12 gap-3 items-start pb-4 border-b border-slate-50 last:border-0"
                  >
                    {/* Numéro */}
                    <div className="col-span-1 flex items-center justify-center pt-6">
                      <span className="w-6 h-6 rounded-full bg-navin-light text-navin-primary text-xs font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                    </div>

                    {/* Médicament */}
                    <div className="col-span-4">
                      <label className="text-xs text-slate-400 mb-1 block">Médicament</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={line.medicament}
                          onChange={(e) => handleMedChange(line.id, "medicament", e.target.value)}
                          placeholder="Nom du médicament..."
                          className="input-navin w-full text-sm"
                        />
                        {aiLoading && line.medicament && (
                          <Loader2
                            size={12}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-navin-primary animate-spin"
                          />
                        )}
                      </div>
                    </div>

                    {/* Dosage */}
                    <div className="col-span-2">
                      <label className="text-xs text-slate-400 mb-1 block">Dosage</label>
                      <input
                        type="text"
                        value={line.dosage}
                        onChange={(e) => handleMedChange(line.id, "dosage", e.target.value)}
                        placeholder="500mg"
                        className="input-navin w-full text-sm"
                      />
                    </div>

                    {/* Fréquence */}
                    <div className="col-span-2">
                      <label className="text-xs text-slate-400 mb-1 block">Fréquence</label>
                      <input
                        type="text"
                        value={line.frequence}
                        onChange={(e) => handleMedChange(line.id, "frequence", e.target.value)}
                        placeholder="3x/jour"
                        className="input-navin w-full text-sm"
                      />
                    </div>

                    {/* Durée */}
                    <div className="col-span-2">
                      <label className="text-xs text-slate-400 mb-1 block">Durée</label>
                      <input
                        type="text"
                        value={line.duree}
                        onChange={(e) => handleMedChange(line.id, "duree", e.target.value)}
                        placeholder="7 jours"
                        className="input-navin w-full text-sm"
                      />
                    </div>

                    {/* Supprimer */}
                    <div className="col-span-1 flex items-center justify-center pt-6">
                      {lines.length > 1 && (
                        <button
                          onClick={() => removeLine(line.id)}
                          className="text-slate-300 hover:text-red-400 transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={addLine}
                className="mt-4 flex items-center gap-2 text-sm text-navin-primary hover:text-navin-secondary transition-colors font-medium"
              >
                <Plus size={16} />
                Ajouter un médicament
              </button>
            </div>

            {/* Actions */}
            <div className="flex gap-3 mt-4">
              <button
                onClick={handleSave}
                disabled={saving}
                className="btn-navin flex items-center gap-2"
              >
                {saving ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Save size={15} />
                )}
                {saving ? "Enregistrement..." : "Enregistrer l'ordonnance"}
              </button>

              <button
                onClick={() => window.print()}
                className="btn-navin-outline flex items-center gap-2"
              >
                <Printer size={15} />
                Imprimer
              </button>

              <button
                onClick={() => router.push("/medecin/consultations")}
                className="btn-navin-outline"
              >
                Retour aux consultations
              </button>
            </div>

            {saved && (
              <div className="mt-3 flex items-center gap-2 text-green-600 text-sm">
                <CheckCircle2 size={16} />
                Ordonnance enregistrée avec succès
              </div>
            )}

            {saveError && (
              <div className="mt-3 flex items-start gap-2 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
                <span>{saveError}</span>
                <button onClick={() => setSaveError(null)} className="ml-auto text-red-400 hover:text-red-600">
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Panneau suggestions IA — visible uniquement si aiMode activé */}
          {aiMode && (
            <div className="w-80 flex-shrink-0 border-l border-slate-200 bg-white overflow-y-auto">
              <div className="p-4">
                <div className="flex items-center gap-2 mb-4">
                  <Sparkles size={15} className="text-navin-primary" />
                  <h3 className="text-sm font-bold text-navin-dark">Suggestions IA</h3>
                  {aiLoading && (
                    <Loader2 size={12} className="text-navin-primary animate-spin ml-auto" />
                  )}
                </div>

                {suggestions.length === 0 && !aiLoading && (
                  <div className="text-center py-8 text-slate-400">
                    <Pill size={28} className="mx-auto mb-2 opacity-30" />
                    <p className="text-xs">Tapez un médicament pour vérification</p>
                    <p className="text-xs">ou décrivez des symptômes ci-dessous</p>
                    <p className="text-xs font-medium text-navin-primary mt-1">
                      pour obtenir des suggestions
                    </p>
                  </div>
                )}

                {/* Liste des suggestions */}
                <div className="space-y-3">
                  {suggestions.map((s, i) => (
                    <div
                      key={i}
                      className={`border rounded-xl p-3 hover:border-navin-primary/40 transition-colors ${
                        s.priority === "first_line"
                          ? "border-green-300 bg-green-50/30"
                          : "border-slate-100"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold text-slate-700">{s.name}</p>
                            {s.priority && (
                              <span
                                className={`text-xs px-2 py-0.5 rounded-full font-semibold flex-shrink-0 ${
                                  PRIORITY_STYLES[s.priority] || PRIORITY_STYLES["alternative"]
                                }`}
                              >
                                {PRIORITY_ICONS[s.priority]} {s.priority_label}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">{s.generic_name}</p>
                        </div>
                        <span className="text-xs font-bold text-navin-primary bg-navin-light px-2 py-0.5 rounded-lg flex-shrink-0">
                          {Math.round(s.confidence_score * 100)}%
                        </span>
                      </div>

                      {s.dosage && (
                        <p className="text-xs text-slate-500 mb-2">
                          {s.dosage} · {s.frequency}
                          {s.duration_days ? ` · ${s.duration_days}j` : ""}
                        </p>
                      )}
                      <p className="text-xs text-slate-400 italic mb-3">{s.justification}</p>

                      <button
                        onClick={() => applySuggestion(s)}
                        className="w-full text-xs font-semibold text-navin-primary bg-navin-light hover:bg-navin-primary hover:text-white px-3 py-1.5 rounded-lg transition-colors"
                      >
                        + Ajouter à l&apos;ordonnance
                      </button>
                    </div>
                  ))}
                </div>

                {/* Suggestions par symptômes */}
                <div className="mt-4 pt-4 border-t border-slate-100">

                  {/* Contexte consultation */}
                  {(motif || note) && (
                    <div className="bg-navin-light rounded-xl p-3 mb-3">
                      <p className="text-xs font-semibold text-navin-primary mb-1">
                        Contexte de la consultation
                      </p>
                      {motif && (
                        <p className="text-xs text-slate-600">
                          <span className="font-medium">Motif :</span> {motif}
                        </p>
                      )}
                      {note && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-medium">Notes :</span>{" "}
                          {note.slice(0, 100)}
                          {note.length > 100 ? "..." : ""}
                        </p>
                      )}
                      <button
                        onClick={() => {
                          const context = [motif, note].filter(Boolean).join(". ");
                          setSymptoms(context);
                          fetchSuggestionsBySymptoms(context);
                        }}
                        className="mt-2 w-full text-xs font-semibold text-navin-primary bg-white hover:bg-navin-primary hover:text-white px-3 py-1.5 rounded-lg transition-colors border border-navin-primary/30"
                      >
                        Analyser depuis la consultation
                      </button>
                    </div>
                  )}

                  <p className="text-xs text-slate-500 font-semibold mb-1">
                    Suggestions par symptômes supplémentaires
                  </p>
                  <textarea
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    placeholder="Ex: douleurs abdominales, ballonnements, nausées..."
                    rows={3}
                    className="input-navin w-full text-xs resize-none"
                  />
                  <button
                    onClick={() => fetchSuggestionsBySymptoms(symptoms)}
                    disabled={!symptoms.trim() || aiLoading}
                    className="mt-2 w-full btn-navin text-xs py-2 disabled:opacity-40 flex items-center justify-center gap-2"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 size={12} className="animate-spin" />
                        Analyse en cours...
                      </>
                    ) : (
                      <>
                        <Sparkles size={12} />
                        Générer des suggestions
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
