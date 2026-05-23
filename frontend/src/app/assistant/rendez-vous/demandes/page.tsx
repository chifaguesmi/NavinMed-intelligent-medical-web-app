"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import NotificationPanel from "@/components/ui/NotificationPanel";
import {
  ArrowLeft, CheckCircle, XCircle, Clock, X,
  Stethoscope, Calendar, Phone, Mail, MessageSquare, Loader2, AlertCircle
} from "lucide-react";
import MessagesPanel from "@/components/ui/MessagesPanel";
import { rendezVousService } from "@/services/rendezVous.service";
import { authService } from "@/services/auth.service";

type StatutRDV = "EN_ATTENTE" | "CONFIRME" | "ANNULE";

interface RendezVous {
  id: string;
  patient_nom: string;
  patient_telephone: string;
  patient_email: string;
  motif: string;
  date_heure: string;
  statut: StatutRDV;
}

// ─── Refuse Modal ─────────────────────────────────────────────────────────────
function RefuseModal({ rdv, onClose, onConfirm }: {
  rdv: RendezVous;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError]   = useState("");

  const handleSubmit = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!reason.trim()) { setError("Veuillez saisir un motif de refus."); return; }
    onConfirm(reason.trim());
  };

  const formatDate  = (s: string) => new Date(s).toLocaleDateString("fr-FR");
  const formatHeure = (s: string) => new Date(s).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[480px] p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-navin-dark text-base">Refuser la demande</h3>
          <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
        </div>

        <div className="bg-slate-50 rounded-xl px-4 py-3 mb-5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-bold text-navin-primary">
              {rdv.patient_nom.split(" ").map(n => n[0]).join("").slice(0, 2)}
            </span>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-700">{rdv.patient_nom}</p>
            <p className="text-xs text-slate-400">{rdv.motif} · {formatDate(rdv.date_heure)} à {formatHeure(rdv.date_heure)}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-navin">Motif du refus <span className="text-red-400">*</span></label>
            <textarea value={reason} onChange={(e) => { setReason(e.target.value); setError(""); }}
              placeholder="Ex: Le créneau demandé n'est pas disponible. Nous vous invitons à choisir une autre date..."
              rows={4} className={`input-navin resize-none w-full ${error ? "border-red-400" : ""}`} />
            {error && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><XCircle size={11} /> {error}</p>}
          </div>

          <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3">
            <p className="text-xs text-orange-700 font-semibold mb-1 flex items-center gap-1.5">
              <MessageSquare size={12} /> Notification automatique
            </p>
            <p className="text-xs text-orange-600">
              Le patient recevra ce motif de refus par <strong>SMS</strong> au {rdv.patient_telephone} et par <strong>email</strong> à {rdv.patient_email}.
            </p>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button type="submit"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors">
              <XCircle size={15} /> Refuser et notifier
            </button>
            <button type="button" onClick={onClose} className="btn-navin-outline text-sm">Annuler</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Demande Card ─────────────────────────────────────────────────────────────
function DemandeCard({ rdv, onAccept, onRefuse }: {
  rdv: RendezVous;
  onAccept: () => void;
  onRefuse: () => void;
}) {
  const isPending  = rdv.statut === "EN_ATTENTE";
  const isAccepted = rdv.statut === "CONFIRME";
  const isRefused  = rdv.statut === "ANNULE";

  const formatDate  = (s: string) => new Date(s).toLocaleDateString("fr-FR");
  const formatHeure = (s: string) => new Date(s).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className={`card-navin p-0 overflow-hidden border-l-4 ${
      isPending  ? "border-l-orange-400" :
      isAccepted ? "border-l-green-400" :
                   "border-l-red-400"
    }`}>
      <div className="px-6 py-5">
        {/* Top row */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
              <span className="text-sm font-bold text-navin-primary">
                {rdv.patient_nom.split(" ").map(n => n[0]).join("").slice(0, 2)}
              </span>
            </div>
            <div>
              <p className="font-bold text-slate-800">{rdv.patient_nom}</p>
              <div className="flex items-center gap-3 mt-0.5">
                <span className="text-xs text-slate-400 flex items-center gap-1"><Phone size={10} /> {rdv.patient_telephone}</span>
                <span className="text-xs text-slate-400 flex items-center gap-1"><Mail size={10} /> {rdv.patient_email}</span>
              </div>
            </div>
          </div>

          <span className={`text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1 flex-shrink-0 ${
            isPending  ? "bg-orange-50 text-orange-700 border border-orange-200" :
            isAccepted ? "bg-green-50 text-green-700 border border-green-200" :
                         "bg-red-50 text-red-600 border border-red-200"
          }`}>
            {isPending  && <><Clock size={11} /> En attente</>}
            {isAccepted && <><CheckCircle size={11} /> Acceptée</>}
            {isRefused  && <><XCircle size={11} /> Refusée</>}
          </span>
        </div>

        {/* Details grid */}
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="bg-slate-50 rounded-xl px-3 py-2.5">
            <p className="text-xs text-slate-400 mb-1 flex items-center gap-1"><Stethoscope size={10} /> Motif</p>
            <p className="text-xs font-semibold text-slate-700">{rdv.motif}</p>
          </div>
          <div className="bg-slate-50 rounded-xl px-3 py-2.5">
            <p className="text-xs text-slate-400 mb-1 flex items-center gap-1"><Calendar size={10} /> Date souhaitée</p>
            <p className="text-xs font-semibold text-slate-700">{formatDate(rdv.date_heure)}</p>
          </div>
          <div className="bg-slate-50 rounded-xl px-3 py-2.5">
            <p className="text-xs text-slate-400 mb-1 flex items-center gap-1"><Clock size={10} /> Heure souhaitée</p>
            <p className="text-xs font-semibold text-slate-700">{formatHeure(rdv.date_heure)}</p>
          </div>
        </div>

        {/* Actions — only for pending */}
        {isPending && (
          <div className="flex items-center gap-3">
            <button onClick={onAccept}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-500 hover:bg-green-600 text-white text-sm font-semibold transition-colors">
              <CheckCircle size={15} /> Accepter le RDV
            </button>
            <button onClick={onRefuse}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 text-sm font-semibold transition-colors">
              <XCircle size={15} /> Refuser
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────
type ToastData = { type: "success" | "error"; message: string } | null;

function Toast({ toast }: { toast: ToastData }) {
  if (!toast) return null;
  return (
    <div className={`fixed top-6 right-6 z-[100] flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border ${
      toast.type === "success" ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"
    }`}>
      {toast.type === "success"
        ? <CheckCircle size={18} className="text-green-500 flex-shrink-0" />
        : <XCircle size={18} className="text-red-500 flex-shrink-0" />}
      <p className="text-sm font-medium">{toast.message}</p>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DemandesPage() {
  const [rdvList,        setRdvList]        = useState<RendezVous[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState("");
  const [refusingRdv,    setRefusingRdv]    = useState<RendezVous | null>(null);
  const [toast,          setToast]          = useState<ToastData>(null);
  const [filterTab,      setFilterTab]      = useState<"all" | "EN_ATTENTE" | "CONFIRME" | "ANNULE">("all");

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  // ── Fetch real appointments ────────────────────────────────────────────────
  useEffect(() => {
    const fetchData = async () => {
      try {
        const user = authService.getCurrentUser();
        if (!user) return;

        const doctorId = user.doctor_related_id || user.user_id;
        const data = await rendezVousService.getByDoctor(doctorId);
        setRdvList(data.items || []);
      } catch {
        setError("Impossible de charger les demandes de rendez-vous.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // ── Accept → CONFIRME (auto-creates patient in backend) ───────────────────
  const handleAccept = async (id: string) => {
    try {
      await rendezVousService.updateStatut(id, "CONFIRME");
      setRdvList(prev => prev.map(r => r.id === id ? { ...r, statut: "CONFIRME" } : r));
      const rdv = rdvList.find(r => r.id === id);
      showToast("success", `RDV de ${rdv?.patient_nom} confirmé — patient ajouté automatiquement.`);
    } catch {
      showToast("error", "Impossible de confirmer ce rendez-vous.");
    }
  };

  // ── Refuse → ANNULE ───────────────────────────────────────────────────────
  const handleRefuse = async (id: string, _reason: string) => {
    try {
      await rendezVousService.updateStatut(id, "ANNULE");
      setRdvList(prev => prev.map(r => r.id === id ? { ...r, statut: "ANNULE" } : r));
      const rdv = rdvList.find(r => r.id === id);
      setRefusingRdv(null);
      showToast("success", `Demande de ${rdv?.patient_nom} refusée.`);
    } catch {
      setRefusingRdv(null);
      showToast("error", "Impossible de refuser ce rendez-vous.");
    }
  };

  const filtered = rdvList.filter(r => filterTab === "all" ? true : r.statut === filterTab);

  const counts = {
    all:       rdvList.length,
    EN_ATTENTE: rdvList.filter(r => r.statut === "EN_ATTENTE").length,
    CONFIRME:   rdvList.filter(r => r.statut === "CONFIRME").length,
    ANNULE:     rdvList.filter(r => r.statut === "ANNULE").length,
  };

  const TABS = [
    { key: "all"       as const, label: `Toutes (${counts.all})`,              color: "text-navin-primary bg-navin-light border-navin-primary" },
    { key: "EN_ATTENTE"as const, label: `En attente (${counts.EN_ATTENTE})`,   color: "text-orange-700 bg-orange-50 border-orange-300" },
    { key: "CONFIRME"  as const, label: `Acceptées (${counts.CONFIRME})`,      color: "text-green-700 bg-green-50 border-green-300" },
    { key: "ANNULE"    as const, label: `Refusées (${counts.ANNULE})`,         color: "text-red-600 bg-red-50 border-red-300" },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <SidebarAssistante />
      <Toast toast={toast} />

      <main className="ml-60 flex-1 p-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Link href="/assistant/rendez-vous"
              className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors">
              <ArrowLeft size={16} className="text-slate-500" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-navin-dark">Demandes de rendez-vous</h1>
              <p className="text-slate-400 text-sm mt-0.5">Validez ou refusez les demandes des patients</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {counts.EN_ATTENTE > 0 && (
              <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-xl px-4 py-2">
                <Clock size={14} className="text-orange-500" />
                <span className="text-sm font-semibold text-orange-700">
                  {counts.EN_ATTENTE} demande{counts.EN_ATTENTE > 1 ? "s" : ""} en attente
                </span>
              </div>
            )}
            <NotificationPanel />
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-2 mb-6">
          {TABS.map((tab) => (
            <button key={tab.key} onClick={() => setFilterTab(tab.key)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
                filterTab === tab.key
                  ? tab.color
                  : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
              }`}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4 flex items-center gap-2">
            <AlertCircle size={15} className="text-red-500 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Cards list */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={32} className="animate-spin text-navin-primary" />
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((rdv) => (
              <DemandeCard key={rdv.id} rdv={rdv}
                onAccept={() => handleAccept(rdv.id)}
                onRefuse={() => setRefusingRdv(rdv)} />
            ))}

            {filtered.length === 0 && (
              <div className="card-navin text-center py-12 text-slate-400">
                <Clock size={32} className="mx-auto mb-3 opacity-30" />
                <p className="font-semibold">Aucune demande dans cette catégorie.</p>
              </div>
            )}
          </div>
        )}
      </main>
      <MessagesPanel />

      {refusingRdv && (
        <RefuseModal rdv={refusingRdv}
          onClose={() => setRefusingRdv(null)}
          onConfirm={(reason) => handleRefuse(refusingRdv.id, reason)} />
      )}
    </div>
  );
}
