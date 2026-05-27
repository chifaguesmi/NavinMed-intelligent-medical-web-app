"use client";

import { useState, useMemo } from "react";
import {
  CheckCircle, XCircle, Clock, X,
  Stethoscope, Calendar, Phone, Mail, MessageSquare,
  Trash2, CalendarX, ChevronDown, BellRing,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
type Status = "confirmed" | "pending" | "canceled";

type RdvEvent = {
  id:              string;
  date:            Date;
  start:           number;
  title:           string;
  subtitle:        string;
  status:          Status;
  phone?:          string;
  email?:          string;
  date_naissance?: string;
};

// ─── Props ────────────────────────────────────────────────────────────────────
interface DemandesRDVProps {
  events:         RdvEvent[];
  onStatusChange: (id: string, status: Status) => void;
  onDelete:       (id: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDate(d: Date) {
  return d.toLocaleDateString("fr-FR");
}
function formatDay(d: Date) {
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
function formatStart(start: number) {
  const h = Math.floor(start);
  const m = Math.round((start % 1) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth()    === b.getMonth()    &&
    a.getDate()     === b.getDate()
  );
}
function initiales(name: string) {
  return name.split(" ").map(n => n[0] ?? "").join("").slice(0, 2).toUpperCase();
}

/**
 * Vérifie si un RDV (date + start décimal) est encore dans le futur par rapport à maintenant.
 * start = heures décimales (ex: 9.5 = 09:30)
 */
function isFuture(date: Date, start: number): boolean {
  const now     = new Date();
  const h       = Math.floor(start);
  const m       = Math.round((start % 1) * 60);
  const rdvTime = new Date(date);
  rdvTime.setHours(h, m, 0, 0);
  return rdvTime > now;
}

/**
 * Vérifie si une date (jour entier) est aujourd'hui ou dans le futur.
 */
function isTodayOrFuture(d: Date): boolean {
  const now   = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day   = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return day >= today;
}

// ─── Cancel / Refuse Modal ────────────────────────────────────────────────────
function CancelModal({ evt, mode, onClose, onConfirm }: {
  evt:       RdvEvent;
  mode:      "refuse" | "cancel";
  onClose:   () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error,  setError]  = useState("");
  const isCancel = mode === "cancel";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) { setError("Veuillez saisir un motif."); return; }
    onConfirm(reason.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[480px] p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-slate-800 text-base">
            {isCancel ? "Annuler le rendez-vous" : "Refuser la demande"}
          </h3>
          <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
        </div>

        <div className="bg-slate-100 rounded-xl px-4 py-3 mb-5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-bold text-blue-800">{initiales(evt.title)}</span>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-700">{evt.title}</p>
            <p className="text-xs text-slate-400">
              {evt.subtitle} · {formatDate(evt.date)} à {formatStart(evt.start)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">
              {isCancel ? "Motif d'annulation" : "Motif du refus"}{" "}
              <span className="text-red-400">*</span>
            </label>
            <textarea
              value={reason}
              onChange={e => { setReason(e.target.value); setError(""); }}
              placeholder={
                isCancel
                  ? "Ex: Indisponibilité imprévue du médecin, urgence..."
                  : "Ex: Le créneau demandé n'est plus disponible..."
              }
              rows={4}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 resize-none text-sm ${
                error ? "border-red-400" : "border-slate-300"
              }`}
            />
            {error && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <XCircle size={11} /> {error}
              </p>
            )}
          </div>

          <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3">
            <p className="text-xs text-orange-700 font-semibold mb-2 flex items-center gap-1.5">
              <MessageSquare size={12} /> Notification automatique au patient
            </p>
            <div className="space-y-1">
              <p className="text-xs text-orange-600 flex items-center gap-1.5">
                <Phone size={10} /> SMS envoyé au <strong>{evt.phone || "—"}</strong>
              </p>
              <p className="text-xs text-orange-600 flex items-center gap-1.5">
                <Mail size={10} /> Email envoyé à <strong>{evt.email || "—"}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button type="submit"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors">
              <XCircle size={15} />
              {isCancel ? "Annuler et notifier" : "Refuser et notifier"}
            </button>
            <button type="button" onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm hover:bg-slate-50">
              Fermer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Cancel Day Modal ─────────────────────────────────────────────────────────
function CancelDayModal({ date, evts, onClose, onConfirm }: {
  date:      Date;
  evts:      RdvEvent[];
  onClose:   () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error,  setError]  = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) { setError("Veuillez saisir un motif."); return; }
    onConfirm(reason.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[500px] p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-slate-800 text-base">Annuler tous les RDV du jour</h3>
          <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
        </div>

        <div className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 mb-4 flex items-center gap-3">
          <CalendarX size={18} className="text-blue-800 flex-shrink-0" />
          <div>
            <p className="text-sm font-bold text-slate-800 capitalize">{formatDay(date)}</p>
            <p className="text-xs text-slate-400">
              {evts.length} RDV confirmé{evts.length > 1 ? "s" : ""} seront annulés et notifiés
            </p>
          </div>
        </div>

        <div className="max-h-36 overflow-y-auto mb-4 space-y-2">
          {evts.map(e => (
            <div key={e.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-blue-800">{initiales(e.title)}</span>
                </div>
                <span className="text-sm font-medium text-slate-700">{e.title}</span>
              </div>
              <span className="text-xs text-slate-400">{formatStart(e.start)}</span>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">
              Motif d'annulation <span className="text-red-400">*</span>
            </label>
            <textarea
              value={reason}
              onChange={e => { setReason(e.target.value); setError(""); }}
              placeholder="Ex: Indisponibilité du médecin ce jour, fermeture exceptionnelle..."
              rows={3}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 resize-none text-sm ${
                error ? "border-red-400" : "border-slate-300"
              }`}
            />
            {error && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <XCircle size={11} /> {error}
              </p>
            )}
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
            <button type="button" onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm hover:bg-slate-50">
              Fermer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Delete Modal ─────────────────────────────────────────────────────────────
function DeleteModal({ name, onConfirm, onClose }: {
  name:      string;
  onConfirm: () => void;
  onClose:   () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[380px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-800 text-base">Supprimer le rendez-vous</h3>
          <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
        </div>
        <p className="text-sm text-slate-500 mb-6">
          Supprimer définitivement le RDV de{" "}
          <span className="font-semibold text-slate-700">{name}</span> ? Cette action est irréversible.
        </p>
        <div className="flex items-center gap-3">
          <button onClick={onConfirm}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors">
            <Trash2 size={14} /> Supprimer
          </button>
          <button onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm hover:bg-slate-50">
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Demande Card ─────────────────────────────────────────────────────────────
function DemandeCard({ evt, onAccept, onRefuse, onDelete }: {
  evt:      RdvEvent;
  onAccept: () => void;
  onRefuse: () => void;
  onDelete: () => void;
}) {
  // Si le créneau est déjà passé, on désactive l'acceptation
  const canAct = isFuture(evt.date, evt.start);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden border-l-4 border-l-orange-400">
      <div className="px-6 py-5">

        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-50 border border-orange-200 flex items-center justify-center flex-shrink-0">
              <span className="text-sm font-bold text-orange-600">{initiales(evt.title)}</span>
            </div>
            <div>
              <p className="font-bold text-slate-800">{evt.title}</p>
              <div className="flex items-center gap-3 mt-0.5">
                {evt.phone && (
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Phone size={10} /> {evt.phone}
                  </span>
                )}
                {evt.email && (
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Mail size={10} /> {evt.email}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Badge statut : En attente uniquement, avec indication si passé */}
          <span className={`text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1 flex-shrink-0 border ${
            canAct
              ? "bg-orange-50 text-orange-700 border-orange-200"
              : "bg-slate-100 text-slate-400 border-slate-200"
          }`}>
            <Clock size={11} />
            {canAct ? "En attente" : "Expiré"}
          </span>
        </div>

        {/* Detail grid */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {[
            {
              icon:  <Stethoscope size={10} />,
              label: "Motif",
              value: evt.subtitle || "—",
            },
            {
              icon:  <Calendar size={10} />,
              label: "Date & Heure",
              value: `${formatDate(evt.date)} à ${formatStart(evt.start)}`,
            },
            {
              icon:  <Phone size={10} />,
              label: "Téléphone",
              value: evt.phone || "—",
            },
            {
              icon:  <Calendar size={10} />,
              label: "Date de naissance",
              value: evt.date_naissance
                ? new Date(evt.date_naissance).toLocaleDateString("fr-FR")
                : "—",
            },
          ].map(item => (
            <div key={item.label} className="bg-slate-50 rounded-xl px-3 py-2.5">
              <p className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                {item.icon} {item.label}
              </p>
              <p className="text-xs font-semibold text-slate-700">{item.value}</p>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          {canAct ? (
            <>
              <button onClick={onAccept}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold transition-colors">
                <CheckCircle size={15} /> Accepter
              </button>
              <button onClick={onRefuse}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 text-sm font-semibold transition-colors">
                <XCircle size={15} /> Refuser
              </button>
            </>
          ) : (
            <span className="text-xs text-slate-400 italic">
              Ce créneau est déjà passé — aucune action possible
            </span>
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
export default function DemandesRDV({ events, onStatusChange, onDelete }: DemandesRDVProps) {
  const [showDayPicker, setShowDayPicker] = useState(false);
  const [cancelModal,   setCancelModal]   = useState<{ evt: RdvEvent; mode: "refuse" | "cancel" } | null>(null);
  const [cancelDayDate, setCancelDayDate] = useState<Date | null>(null);
  const [deleteEvt,     setDeleteEvt]     = useState<RdvEvent | null>(null);

  // ── Uniquement les demandes EN ATTENTE, triées par date ───────────────────
  const pendingEvents = useMemo(() =>
    events
      .filter(e => e.status === "pending")
      .slice()
      .sort((a, b) => a.date.getTime() - b.date.getTime()),
    [events],
  );

  // ── Jours avec RDV confirmés à partir d'aujourd'hui (pour annulation groupée)
  // Filtre : date >= aujourd'hui ET heure > maintenant (pour aujourd'hui)
  const confirmedDays = useMemo(() => {
    const days = new Map<string, RdvEvent[]>();
    events
      .filter(e => e.status === "confirmed" && isFuture(e.date, e.start))
      .forEach(e => {
        const key = e.date.toDateString();
        if (!days.has(key)) days.set(key, []);
        days.get(key)!.push(e);
      });
    return Array.from(days.entries())
      .map(([key, evts]) => ({
        key,
        date:  evts[0].date,
        evts:  evts.sort((a, b) => a.start - b.start),
        label: formatDay(evts[0].date),
      }))
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [events]);

  // ── Annulation groupée : cancel tous les confirmés futurs du jour ─────────
  const handleCancelDay = (date: Date) => {
    events
      .filter(e => e.status === "confirmed" && isSameDay(e.date, date) && isFuture(e.date, e.start))
      .forEach(e => onStatusChange(e.id, "canceled"));
    setCancelDayDate(null);
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="p-6 max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <BellRing className="w-5 h-5 text-orange-500" /> Demandes en attente
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {pendingEvents.length === 0
              ? "Aucune demande en attente"
              : `${pendingEvents.length} demande${pendingEvents.length > 1 ? "s" : ""} à traiter`}
          </p>
        </div>

        {/* Annulation groupée — seulement si des jours futurs existent */}
        {confirmedDays.length > 0 && (
          <div className="relative">
            <button
              onClick={() => setShowDayPicker(v => !v)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-red-600 text-sm font-semibold hover:bg-red-100 transition-colors"
            >
              <CalendarX size={15} /> Annuler un jour
              <ChevronDown size={13} className={`transition-transform ${showDayPicker ? "rotate-180" : ""}`} />
            </button>

            {showDayPicker && (
              <div className="absolute top-12 right-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 w-64 space-y-1">
                <p className="text-xs font-semibold text-slate-400 px-2 pb-1">
                  Choisir un jour (à partir d'aujourd'hui)
                </p>
                {confirmedDays.map(day => (
                  <button
                    key={day.key}
                    onClick={() => { setCancelDayDate(day.date); setShowDayPicker(false); }}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-red-50 transition-colors"
                  >
                    <p className="text-sm font-semibold text-slate-700 capitalize">{day.label}</p>
                    <p className="text-xs text-slate-400">
                      {day.evts.length} RDV confirmé{day.evts.length > 1 ? "s" : ""} à venir
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cards — demandes en attente uniquement */}
      <div className="space-y-4">
        {pendingEvents.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 text-center py-16 text-slate-400">
            <BellRing size={36} className="mx-auto mb-3 opacity-20" />
            <p className="font-semibold">Aucune demande en attente</p>
            <p className="text-xs mt-1">Les nouvelles demandes apparaîtront ici</p>
          </div>
        ) : (
          pendingEvents.map(evt => (
            <DemandeCard
              key={evt.id}
              evt={evt}
              onAccept={() => onStatusChange(evt.id, "confirmed")}
              onRefuse={() => setCancelModal({ evt, mode: "refuse" })}
              onDelete={() => setDeleteEvt(evt)}
            />
          ))
        )}
      </div>

      {/* ── Modals ─────────────────────────────────────────────────────────── */}
      {cancelModal && (
        <CancelModal
          evt={cancelModal.evt}
          mode={cancelModal.mode}
          onClose={() => setCancelModal(null)}
          onConfirm={() => {
            onStatusChange(cancelModal.evt.id, "canceled");
            setCancelModal(null);
          }}
        />
      )}

      {cancelDayDate && (
        <CancelDayModal
          date={cancelDayDate}
          evts={events.filter(
            e => e.status === "confirmed"
              && isSameDay(e.date, cancelDayDate)
              && isFuture(e.date, e.start),
          )}
          onClose={() => setCancelDayDate(null)}
          onConfirm={() => handleCancelDay(cancelDayDate)}
        />
      )}

      {deleteEvt && (
        <DeleteModal
          name={deleteEvt.title}
          onClose={() => setDeleteEvt(null)}
          onConfirm={() => { onDelete(deleteEvt.id); setDeleteEvt(null); }}
        />
      )}
    </div>
  );
}