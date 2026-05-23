"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import {
  ArrowLeft, CheckCircle, XCircle, Clock, X,
  Stethoscope, Calendar, Phone, Mail, MessageSquare,
  Loader2, AlertCircle, Trash2, CalendarX, ChevronDown,
} from "lucide-react";
import { rendezVousService } from "@/services/rendezVous.service";
import { authService } from "@/services/auth.service";

// ─── Types ────────────────────────────────────────────────────────────────────
type StatutRDV = "EN_ATTENTE" | "CONFIRME" | "ANNULE";

interface RendezVous {
  id: string;
  patient_nom: string;
  patient_telephone: string;
  patient_email: string;
  motif: string;
  date_heure: string;
  statut: StatutRDV;
  patient_date_naissance?: string;
}

type ToastData = { type: "success" | "error"; message: string } | null;

// ─── Props ────────────────────────────────────────────────────────────────────
interface DemandesRDVProps {
  role: "medecin" | "assistant";
  sidebar: React.ReactNode;
  guard?: React.ComponentType<{ children: React.ReactNode }>;
  backHref: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatDate = (s: string) => new Date(s).toLocaleDateString("fr-FR");
const formatHeure = (s: string) => new Date(s).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const formatDay = (s: string) => new Date(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ toast }: { toast: ToastData }) {
  if (!toast) return null;
  return (
    <div className={`fixed top-6 right-6 z-[100] flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border ${toast.type === "success" ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"
      }`}>
      {toast.type === "success"
        ? <CheckCircle size={18} className="text-green-500 flex-shrink-0" />
        : <XCircle size={18} className="text-red-500 flex-shrink-0" />}
      <p className="text-sm font-medium">{toast.message}</p>
    </div>
  );
}

// ─── Cancel / Refuse Modal ────────────────────────────────────────────────────
function CancelModal({ rdv, mode, onClose, onConfirm }: {
  rdv: RendezVous;
  mode: "refuse" | "cancel";
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const isCancel = mode === "cancel";

  const handleSubmit = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!reason.trim()) { setError("Veuillez saisir un motif."); return; }
    onConfirm(reason.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[480px] p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-navin-dark text-base">
            {isCancel ? "Annuler le rendez-vous" : "Refuser la demande"}
          </h3>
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
            <label className="label-navin">
              {isCancel ? "Motif d'annulation" : "Motif du refus"} <span className="text-red-400">*</span>
            </label>
            <textarea value={reason}
              onChange={(e) => { setReason(e.target.value); setError(""); }}
              placeholder={isCancel
                ? "Ex: Indisponibilité imprévue du médecin, urgence..."
                : "Ex: Le créneau demandé n'est plus disponible..."}
              rows={4} className={`input-navin resize-none w-full ${error ? "border-red-400" : ""}`} />
            {error && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><XCircle size={11} /> {error}</p>}
          </div>
          <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3">
            <p className="text-xs text-orange-700 font-semibold mb-2 flex items-center gap-1.5">
              <MessageSquare size={12} /> Notification automatique au patient
            </p>
            <div className="space-y-1">
              <p className="text-xs text-orange-600 flex items-center gap-1.5">
                <Phone size={10} /> SMS envoyé au <strong>{rdv.patient_telephone || "—"}</strong>
              </p>
              <p className="text-xs text-orange-600 flex items-center gap-1.5">
                <Mail size={10} /> Email envoyé à <strong>{rdv.patient_email || "—"}</strong>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <button type="submit"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors">
              <XCircle size={15} />
              {isCancel ? "Annuler et notifier" : "Refuser et notifier"}
            </button>
            <button type="button" onClick={onClose} className="btn-navin-outline text-sm">Fermer</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Cancel Day Modal ─────────────────────────────────────────────────────────
function CancelDayModal({ date, rdvs, onClose, onConfirm }: {
  date: string;
  rdvs: RendezVous[];
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const confirmedRdvs = rdvs.filter(r => r.statut === "CONFIRME");

  const handleSubmit = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!reason.trim()) { setError("Veuillez saisir un motif."); return; }
    onConfirm(reason.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[500px] p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-navin-dark text-base">Annuler tous les RDV du jour</h3>
          <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
        </div>
        <div className="bg-navin-light border border-blue-100 rounded-xl px-4 py-3 mb-4 flex items-center gap-3">
          <CalendarX size={18} className="text-navin-primary flex-shrink-0" />
          <div>
            <p className="text-sm font-bold text-navin-dark capitalize">{formatDay(date)}</p>
            <p className="text-xs text-slate-400">
              {confirmedRdvs.length} RDV confirmé{confirmedRdvs.length > 1 ? "s" : ""} seront annulés et notifiés
            </p>
          </div>
        </div>
        <div className="max-h-36 overflow-y-auto mb-4 space-y-2">
          {confirmedRdvs.map(r => (
            <div key={r.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-navin-primary">
                    {r.patient_nom.split(" ").map(n => n[0]).join("").slice(0, 2)}
                  </span>
                </div>
                <span className="text-sm font-medium text-slate-700">{r.patient_nom}</span>
              </div>
              <span className="text-xs text-slate-400">{formatHeure(r.date_heure)}</span>
            </div>
          ))}
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-navin">Motif d'annulation <span className="text-red-400">*</span></label>
            <textarea value={reason}
              onChange={(e) => { setReason(e.target.value); setError(""); }}
              placeholder="Ex: Indisponibilité du médecin ce jour, fermeture exceptionnelle..."
              rows={3} className={`input-navin resize-none w-full ${error ? "border-red-400" : ""}`} />
            {error && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><XCircle size={11} /> {error}</p>}
          </div>
          <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3">
            <p className="text-xs text-orange-700 font-semibold flex items-center gap-1.5">
              <MessageSquare size={12} /> SMS + email envoyés à tous les patients concernés
            </p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <button type="submit"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors">
              <CalendarX size={15} /> Annuler tous et notifier
            </button>
            <button type="button" onClick={onClose} className="btn-navin-outline text-sm">Fermer</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Delete Modal ─────────────────────────────────────────────────────────────
function DeleteModal({ patient, onConfirm, onClose }: {
  patient: string; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[380px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-navin-dark text-base">Supprimer le rendez-vous</h3>
          <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
        </div>
        <p className="text-sm text-slate-500 mb-6">
          Supprimer définitivement le RDV de{" "}
          <span className="font-semibold text-slate-700">{patient}</span> ? Cette action est irréversible.
        </p>
        <div className="flex items-center gap-3">
          <button onClick={onConfirm}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors">
            <Trash2 size={14} /> Supprimer
          </button>
          <button onClick={onClose} className="btn-navin-outline text-sm">Annuler</button>
        </div>
      </div>
    </div>
  );
}

// ─── Demande Card ─────────────────────────────────────────────────────────────
function DemandeCard({ rdv, onAccept, onRefuse, onCancel, onDelete }: {
  rdv: RendezVous;
  onAccept: () => void;
  onRefuse: () => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const isPending = rdv.statut === "EN_ATTENTE";
  const isAccepted = rdv.statut === "CONFIRME";
  const isRefused = rdv.statut === "ANNULE";

  return (
    <div className={`card-navin p-0 overflow-hidden border-l-4 ${isPending ? "border-l-orange-400" :
      isAccepted ? "border-l-green-400" : "border-l-red-400"
      }`}>
      <div className="px-6 py-5">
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
          <span className={`text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1 flex-shrink-0 ${isPending ? "bg-orange-50 text-orange-700 border border-orange-200" :
            isAccepted ? "bg-green-50 text-green-700 border border-green-200" :
              "bg-red-50 text-red-600 border border-red-200"
            }`}>
            {isPending && <><Clock size={11} /> En attente</>}
            {isAccepted && <><CheckCircle size={11} /> Confirmé</>}
            {isRefused && <><XCircle size={11} /> Annulé</>}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 mb-4">
          {[
            { icon: <Stethoscope size={10} />, label: "Motif", value: rdv.motif },
            { icon: <Calendar size={10} />, label: "Date & Heure", value: `${formatDate(rdv.date_heure)} à ${formatHeure(rdv.date_heure)}` },
            { icon: <Phone size={10} />, label: "Téléphone", value: rdv.patient_telephone || "—" },
            { icon: <Calendar size={10} />, label: "Date de naissance", value: rdv.patient_date_naissance ? new Date(rdv.patient_date_naissance).toLocaleDateString("fr-FR") : "—" },
          ].map(item => (
            <div key={item.label} className="bg-slate-50 rounded-xl px-3 py-2.5">
              <p className="text-xs text-slate-400 mb-1 flex items-center gap-1">{item.icon} {item.label}</p>
              <p className="text-xs font-semibold text-slate-700">{item.value}</p>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {isPending && (
            <>
              <button onClick={onAccept}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-500 hover:bg-green-600 text-white text-sm font-semibold transition-colors">
                <CheckCircle size={15} /> Accepter
              </button>
              <button onClick={onRefuse}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 text-sm font-semibold transition-colors">
                <XCircle size={15} /> Refuser
              </button>
            </>
          )}
          {isAccepted && (
            <button onClick={onCancel}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-orange-200 text-orange-600 hover:bg-orange-50 text-sm font-semibold transition-colors">
              <XCircle size={15} /> Annuler et notifier
            </button>
          )}
          <button onClick={onDelete}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 text-slate-400 hover:bg-red-50 hover:text-red-500 hover:border-red-200 text-sm font-semibold transition-colors ml-auto">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Composant principal ──────────────────────────────────────────────────────
function DemandesRDVInner({ role, sidebar, guard: Guard, backHref }: DemandesRDVProps) {
  const [rdvList, setRdvList] = useState<RendezVous[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelRdv, setCancelRdv] = useState<{ rdv: RendezVous; mode: "refuse" | "cancel" } | null>(null);
  const [cancelDayDate, setCancelDayDate] = useState<string | null>(null);
  const [deleteRdv, setDeleteRdv] = useState<RendezVous | null>(null);
  const [toast, setToast] = useState<ToastData>(null);
  const [filterTab, setFilterTab] = useState<"all" | StatutRDV>("all");
  const [showDayPicker, setShowDayPicker] = useState(false);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  // ✅ fetchData extrait pour être réutilisé par visibilitychange
  const fetchData = async () => {
    try {
      setLoading(true);
      const user = authService.getCurrentUser();
      if (!user) return;
      const doctorId = role === "assistant"
        ? (user.doctor_related_id || user.user_id)
        : user.user_id;
      const data = await rendezVousService.getByDoctor(doctorId);
      setRdvList(data.items || []);
    } catch {
      setError("Impossible de charger les demandes de rendez-vous.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // ✅ Recharge automatiquement quand l'utilisateur revient sur la page
    // (ex: après suppression depuis le calendrier)
    const handleVisibility = () => {
      if (document.visibilityState === "visible") fetchData();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleAccept = async (id: string) => {
    try {
      await rendezVousService.updateStatut(id, "CONFIRME");
      setRdvList(prev => prev.map(r => r.id === id ? { ...r, statut: "CONFIRME" } : r));
      showToast("success", "RDV confirmé.");
    } catch {
      showToast("error", "Impossible de confirmer ce rendez-vous.");
    }
  };

  const handleCancelOrRefuse = async (id: string, _reason: string) => {
    try {
      await rendezVousService.updateStatut(id, "ANNULE");
      setRdvList(prev => prev.map(r => r.id === id ? { ...r, statut: "ANNULE" } : r));
      const rdv = rdvList.find(r => r.id === id);
      setCancelRdv(null);
      showToast("success", `RDV de ${rdv?.patient_nom} annulé — patient notifié.`);
    } catch {
      setCancelRdv(null);
      showToast("error", "Impossible d'annuler ce rendez-vous.");
    }
  };

  const handleCancelDay = async (date: string, _reason: string) => {
    const toCancel = rdvList.filter(r => {
      const sameDay = new Date(r.date_heure).toDateString() === new Date(date).toDateString();
      return sameDay && r.statut === "CONFIRME";
    });
    try {
      await Promise.all(toCancel.map(r => rendezVousService.updateStatut(r.id, "ANNULE")));
      setRdvList(prev => prev.map(r =>
        toCancel.find(c => c.id === r.id) ? { ...r, statut: "ANNULE" } : r
      ));
      setCancelDayDate(null);
      setShowDayPicker(false);
      showToast("success", `${toCancel.length} RDV annulé${toCancel.length > 1 ? "s" : ""} — patients notifiés.`);
    } catch {
      setCancelDayDate(null);
      showToast("error", "Erreur lors de l'annulation groupée.");
    }
  };

  // ✅ Supprime du backend ET retire immédiatement de l'état local
  const handleDelete = async (id: string) => {
    try {
      await rendezVousService.delete(id);
      setRdvList(prev => prev.filter(r => r.id !== id));
      setDeleteRdv(null);
      showToast("success", "RDV supprimé.");
    } catch {
      setDeleteRdv(null);
      showToast("error", "Impossible de supprimer ce rendez-vous.");
    }
  };

  const confirmedDays = useMemo(() => {
    const days = new Map<string, RendezVous[]>();
    rdvList
      .filter(r => r.statut === "CONFIRME")
      .forEach(r => {
        const key = new Date(r.date_heure).toDateString();
        if (!days.has(key)) days.set(key, []);
        days.get(key)!.push(r);
      });
    return Array.from(days.entries()).map(([key, rdvs]) => ({
      key,
      date: rdvs[0].date_heure,
      rdvs,
      label: formatDay(rdvs[0].date_heure),
    }));
  }, [rdvList]);

  const filtered = rdvList.filter(r => filterTab === "all" || r.statut === filterTab);

  const counts = {
    all: rdvList.length,
    EN_ATTENTE: rdvList.filter(r => r.statut === "EN_ATTENTE").length,
    CONFIRME: rdvList.filter(r => r.statut === "CONFIRME").length,
    ANNULE: rdvList.filter(r => r.statut === "ANNULE").length,
  };

  const TABS = [
    { key: "all" as const, label: `Toutes (${counts.all})`, color: "text-navin-primary bg-navin-light border-navin-primary" },
    { key: "EN_ATTENTE" as const, label: `En attente (${counts.EN_ATTENTE})`, color: "text-orange-700 bg-orange-50 border-orange-300" },
    { key: "CONFIRME" as const, label: `Confirmées (${counts.CONFIRME})`, color: "text-green-700 bg-green-50 border-green-300" },
    { key: "ANNULE" as const, label: `Annulées (${counts.ANNULE})`, color: "text-red-600 bg-red-50 border-red-300" },
  ];

  const content = (
    <div className="flex min-h-screen bg-slate-50">
      {sidebar}
      <Toast toast={toast} />

      <main className="ml-60 flex-1 p-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Link href={backHref}
              className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors">
              <ArrowLeft size={16} className="text-slate-500" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-navin-dark">Demandes de rendez-vous</h1>
              <p className="text-slate-400 text-sm mt-0.5">Gérez et suivez les rendez-vous des patients</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {counts.EN_ATTENTE > 0 && (
              <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-xl px-4 py-2">
                <Clock size={14} className="text-orange-500" />
                <span className="text-sm font-semibold text-orange-700">
                  {counts.EN_ATTENTE} en attente
                </span>
              </div>
            )}
            {confirmedDays.length > 0 && (
              <div className="relative">
                <button onClick={() => setShowDayPicker(!showDayPicker)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-red-600 text-sm font-semibold hover:bg-red-100 transition-colors">
                  <CalendarX size={15} /> Annuler un jour
                  <ChevronDown size={13} className={`transition-transform ${showDayPicker ? "rotate-180" : ""}`} />
                </button>
                {showDayPicker && (
                  <div className="absolute top-12 right-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 w-64 space-y-1">
                    <p className="text-xs font-semibold text-slate-400 px-2 pb-1">Choisir un jour</p>
                    {confirmedDays.map(day => (
                      <button key={day.key} onClick={() => { setCancelDayDate(day.date); setShowDayPicker(false); }}
                        className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-red-50 transition-colors">
                        <p className="text-sm font-semibold text-slate-700 capitalize">{day.label}</p>
                        <p className="text-xs text-slate-400">{day.rdvs.length} RDV confirmé{day.rdvs.length > 1 ? "s" : ""}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <NotificationPanel />
          </div>
        </div>

        <div className="flex items-center gap-2 mb-6">
          {TABS.map((tab) => (
            <button key={tab.key} onClick={() => setFilterTab(tab.key)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${filterTab === tab.key ? tab.color : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                }`}>
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4 flex items-center gap-2">
            <AlertCircle size={15} className="text-red-500 flex-shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={32} className="animate-spin text-navin-primary" />
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((rdv) => (
              <DemandeCard key={rdv.id} rdv={rdv}
                onAccept={() => handleAccept(rdv.id)}
                onRefuse={() => setCancelRdv({ rdv, mode: "refuse" })}
                onCancel={() => setCancelRdv({ rdv, mode: "cancel" })}
                onDelete={() => setDeleteRdv(rdv)}
              />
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

      {cancelRdv && (
        <CancelModal
          rdv={cancelRdv.rdv}
          mode={cancelRdv.mode}
          onClose={() => setCancelRdv(null)}
          onConfirm={(reason) => handleCancelOrRefuse(cancelRdv.rdv.id, reason)}
        />
      )}

      {cancelDayDate && (
        <CancelDayModal
          date={cancelDayDate}
          rdvs={rdvList.filter(r => new Date(r.date_heure).toDateString() === new Date(cancelDayDate).toDateString())}
          onClose={() => setCancelDayDate(null)}
          onConfirm={(reason) => handleCancelDay(cancelDayDate, reason)}
        />
      )}

      {deleteRdv && (
        <DeleteModal
          patient={deleteRdv.patient_nom}
          onClose={() => setDeleteRdv(null)}
          onConfirm={() => handleDelete(deleteRdv.id)}
        />
      )}
    </div>
  );

  return Guard ? <Guard>{content}</Guard> : content;
}

export default function DemandesRDV(props: DemandesRDVProps) {
  return <DemandesRDVInner {...props} />;
}