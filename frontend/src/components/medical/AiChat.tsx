"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Bot, User, Loader2, FileText, Download } from "lucide-react";
import ReportModal from "@/components/medical/ReportModal";
import { getRecommendations } from "@/services/ai.service";

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  time: string;
  reportPatient?: string;
};

// ---------------------------------------------------------------------------
// Réponses statiques (fallback quand aucun patient n'est sélectionné)
// ---------------------------------------------------------------------------

const MOCK_RESPONSES: Record<string, string> = {
  default:     "Je suis votre assistant médical IA NavinMed. Je peux vous aider avec des recommandations de médicaments, des interactions médicamenteuses, et bien plus encore. Comment puis-je vous aider ?",
  diagnostic:  "Sur la base des symptômes décrits (fièvre, fatigue, douleurs articulaires), les diagnostics différentiels à considérer sont :\n\n• Grippe — très probable si début brutal\n• Arthrite réactive — si antécédent d'infection récente\n• Lupus érythémateux — si symptômes chroniques\n• Infection virale — EBV, CMV à écarter\n\nJe recommande une NFS, CRP, VS et bilan auto-immun en première intention.",
  traitement:  "Pour une hypertension artérielle de stade 1 (140–159/90–99 mmHg) sans comorbidités :\n\n• 1ère ligne : IEC (ramipril 5mg/j) ou ARA II\n• Alternative : Amlodipine 5mg/j si intolérance aux IEC\n• Mesures hygiéno-diététiques : réduction sel < 5g/j, activité physique 30min/j\n• Suivi : contrôle TA à 4 semaines\n\nRéévaluation à 3 mois recommandée.",
  interaction: "Interaction détectée entre Warfarine et Ibuprofène :\n\n⚠️ Risque élevé — Association déconseillée\n\n• L'ibuprofène inhibe l'agrégation plaquettaire et peut potentialiser l'effet anticoagulant\n• Risque hémorragique significativement augmenté\n\nAlternative recommandée : Paracétamol 1g × 3/j (à privilégier chez les patients sous AVK)",
};

function getMockResponse(input: string): { text: string; reportPatient?: string } {
  const lower = input.toLowerCase();

  const reportMatch =
    lower.match(/rapport.+(?:patient|pour|de)\s+['"«]?([a-zàâéèêëîïôùûüç\s]+)['"»]?/i) ??
    lower.match(/générer?.+rapport.+([a-zàâéèêëîïôùûüç\s]{3,})/i) ??
    lower.match(/rapport.+(?:jean|dupont|marie|pierre|clara|amine|manel|karim|ahmed|sara|sandra)[\s\w]*/i);

  if (reportMatch || (lower.includes("rapport") && lower.includes("patient"))) {
    const nameMatch =
      input.match(/['«"](.*?)['»"]/) ??
      input.match(/(?:patient|pour|de)\s+([A-ZÀ-Ü][a-zà-ü]+(?:\s+[A-ZÀ-Ü][a-zà-ü]+)*)/i);
    const patientName = nameMatch ? nameMatch[1] : "Jean Dupont";
    return {
      text: `Le rapport médical pour ${patientName} a été généré avec succès. Cliquez sur le bouton ci-dessous pour le télécharger.`,
      reportPatient: patientName,
    };
  }

  if (lower.includes("diagnostic") || lower.includes("symptôme") || lower.includes("fièvre") || lower.includes("douleur"))
    return { text: MOCK_RESPONSES.diagnostic };
  if (lower.includes("traitement") || lower.includes("hypertension") || lower.includes("médicament") || lower.includes("dose"))
    return { text: MOCK_RESPONSES.traitement };
  if (lower.includes("interaction") || lower.includes("warfarine") || lower.includes("ibuprofène"))
    return { text: MOCK_RESPONSES.interaction };
  return { text: MOCK_RESPONSES.default };
}

// ---------------------------------------------------------------------------
// Formateur de réponse API (version dynamique)
// ---------------------------------------------------------------------------

function formatResponse(result: Awaited<ReturnType<typeof getRecommendations>>): string {
  const lines: string[] = [];

  if (result.summary) lines.push(result.summary);

  if (result.suggestions.length > 0) {
    lines.push("\n💊 Médicaments suggérés :");
    result.suggestions.forEach((s) => {
      let line = `• ${s.name}`;
      if (s.generic_name) line += ` (${s.generic_name})`;
      if (s.dosage) line += ` — ${s.dosage}`;
      if (s.frequency) line += `, ${s.frequency}`;
      lines.push(line);
      if (s.justification) lines.push(`  ${s.justification}`);
    });
  }

  if (result.alerts.length > 0) {
    lines.push("\n⚠️ Alertes :");
    result.alerts.forEach((a) => {
      lines.push(`• [${a.severity.toUpperCase()}] ${a.message}`);
      if (a.alternative) lines.push(`  Alternative : ${a.alternative}`);
    });
  }

  return lines.join("\n") || "Aucune recommandation disponible.";
}

function patientContextMissing(errorMsg: string): string {
  if (errorMsg?.includes("patient_id") || errorMsg?.includes("uuid")) {
    return "Pour obtenir des recommandations personnalisées, veuillez d'abord ouvrir la fiche d'un patient depuis la section Consultations. Je pourrai alors analyser son dossier médical complet.";
  }
  return `Une erreur s'est produite : ${errorMsg}\n\nVérifiez que le backend est bien démarré sur http://127.0.0.1:8000`;
}

function now() {
  return new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

// ---------------------------------------------------------------------------
// Composant principal
// ---------------------------------------------------------------------------

export default function AiChat() {
  const [messages,      setMessages]      = useState<Message[]>([
    { id: "0", role: "assistant", text: MOCK_RESPONSES.default, time: now() },
  ]);
  const [input,         setInput]         = useState("");
  const [loading,       setLoading]       = useState(false);
  const [reportPatient, setReportPatient] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // send : appelle l'API si un patient est sélectionné, sinon répond avec le mock
  const send = useCallback(async (text: string) => {
    if (!text.trim() || loading) return;

    const userMsg: Message = { id: Date.now().toString(), role: "user", text, time: now() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const patientId      = localStorage.getItem("current_patient_id") || "";
    const consultationId = localStorage.getItem("current_consultation_id") || "";
    const docteurId      = localStorage.getItem("docteur_id") || "";

    // Notifie AiSuggestions des nouveaux symptômes saisis
    window.dispatchEvent(new CustomEvent("ai-symptoms-update", { detail: text }));

    if (patientId && docteurId) {
      // --- Version dynamique : appel API ---
      try {
        const result = await getRecommendations({
          patient_id:      patientId,
          consultation_id: consultationId || "00000000-0000-0000-0000-000000000000",
          docteur_id:      docteurId,
          symptoms:        text,
          current_meds:    [],
        });
        setMessages((prev) => [...prev, {
          id:   (Date.now() + 1).toString(),
          role: "assistant",
          text: formatResponse(result),
          time: now(),
        }]);
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : "Erreur inconnue";
        setMessages((prev) => [...prev, {
          id:   (Date.now() + 1).toString(),
          role: "assistant",
          text: patientContextMissing(errMsg),
          time: now(),
        }]);
      } finally {
        setLoading(false);
      }
    } else {
      // --- Version statique : réponse mock après délai simulé ---
      setTimeout(() => {
        const response = getMockResponse(text);
        setMessages((prev) => [...prev, {
          id:            (Date.now() + 1).toString() + "r",
          role:          "assistant",
          text:          response.text,
          time:          now(),
          reportPatient: response.reportPatient,
        }]);
        setLoading(false);
      }, 1200);
    }
  }, [loading]);

  useEffect(() => {
    const handler = (e: Event) => send((e as CustomEvent).detail);
    window.addEventListener("ai-quick-action", handler);
    return () => window.removeEventListener("ai-quick-action", handler);
  }, [send]);

  return (
    <>
      <div className="flex flex-col h-full bg-white">

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 bg-slate-50/50">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                msg.role === "assistant" ? "bg-navin-light" : "bg-navin-primary"
              }`}>
                {msg.role === "assistant"
                  ? <Bot  size={15} className="text-navin-primary" />
                  : <User size={15} className="text-white" />}
              </div>
              <div className={`max-w-[75%] flex flex-col gap-1 ${msg.role === "user" ? "items-end" : "items-start"}`}>
                <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-line ${
                  msg.role === "assistant"
                    ? "bg-white border border-slate-100 text-slate-700 shadow-sm"
                    : "bg-navin-primary text-white"
                }`}>
                  {msg.text}

                  {msg.reportPatient && (
                    <button
                      onClick={() => setReportPatient(msg.reportPatient!)}
                      className="mt-3 flex items-center gap-2 bg-white/20 hover:bg-white/30 border border-white/30 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-colors w-full justify-center"
                    >
                      <FileText size={14} />
                      Voir & Télécharger le rapport — {msg.reportPatient}
                      <Download size={13} />
                    </button>
                  )}
                </div>
                <span className="text-xs text-slate-300">{msg.time}</span>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                <Bot size={15} className="text-navin-primary" />
              </div>
              <div className="px-4 py-3 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center gap-2">
                <Loader2 size={14} className="text-navin-primary animate-spin" />
                <span className="text-xs text-slate-400">Analyse en cours avec NavinMed IA...</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="px-6 py-4 border-t border-slate-100 bg-white flex-shrink-0">
          <div className="flex items-center gap-3 bg-slate-50 rounded-xl border border-slate-200 px-4 py-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send(input)}
              placeholder="Posez votre question médicale..."
              className="flex-1 bg-transparent text-sm text-navin-dark placeholder-slate-400 focus:outline-none"
            />
            <button
              onClick={() => send(input)}
              disabled={!input.trim() || loading}
              className="w-8 h-8 rounded-lg bg-navin-primary flex items-center justify-center hover:bg-navin-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              <Send size={14} className="text-white" />
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-2 text-center">
            NavinMed IA · Les réponses sont à titre indicatif et doivent être validées par un médecin.
          </p>
        </div>
      </div>

      {reportPatient && (
        <ReportModal patientName={reportPatient} onClose={() => setReportPatient(null)} />
      )}
    </>
  );
}
