"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
    Calendar, Clock, Plus, Check, X, User, Phone, Mail,
    Filter, History, Trash2, ChevronLeft, ChevronRight,
    CheckCircle2, XCircle, CheckCircle, Stethoscope, BellRing,
    CalendarDays, Save, Settings2,
} from "lucide-react";
import { rendezVousService } from "@/services/rendezVous.service";
import { assistantService } from "@/services/assistant.service";
import { patientService } from "@/services/patient.service";
import docteurService from "@/services/docteurService";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import api from "@/lib/api";

const HOURS = Array.from({ length: 11 }, (_, i) => i + 8);
const START_HOUR = 8;
const HOUR_HEIGHT = 72;
const USER_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const DAYS_SHORT_FR = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
const DAYS_LONG_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

function isSameDay(a: Date, b: Date) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
function isToday(d: Date) { return isSameDay(d, new Date()); }
function addDays(d: Date, n: number): Date { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function addMonths(d: Date, n: number): Date { const r = new Date(d); r.setMonth(r.getMonth() + n); return r; }
function subMonths(d: Date, n: number) { return addMonths(d, -n); }
function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }
function eachDayOfInterval(start: Date, end: Date): Date[] {
    const days: Date[] = [], cur = new Date(start);
    while (cur <= end) { days.push(new Date(cur)); cur.setDate(cur.getDate() + 1); }
    return days;
}
function startOfWeek(d: Date): Date {
    const day = d.getDay(), diff = day === 0 ? -6 : 1 - day; return addDays(d, diff);
}
function format(d: Date, token: string): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    const day = d.getDate(), month = d.getMonth(), year = d.getFullYear(), dow = d.getDay();
    return token
        .replace("EEEE", DAYS_LONG_FR[dow]).replace("EEE", DAYS_SHORT_FR[dow].slice(0, 3))
        .replace("MMMM", MONTHS_FR[month]).replace("MMM", MONTHS_FR[month].slice(0, 3))
        .replace("yyyy", String(year)).replace("MM", pad(month + 1))
        .replace("dd", pad(day)).replace("d", String(day));
}

export type ViewMode = "agenda" | "week" | "history" | "demandes" | "disponibilites";
export type Status = "confirmed" | "pending" | "canceled";

export type RdvEvent = {
    id: string; dayIndex: number; date: Date; start: number; duration: number;
    title: string; subtitle: string; status: Status; phone?: string; email?: string;
    date_naissance?: string;
};

type Disponibilite = {
    id?: string; jour_semaine: number; heure_debut: string;
    heure_fin: string; duree_consultation: number; actif?: boolean;
};

type PatientItem = {
    id: string; nom: string; prenom: string;
    email?: string; numero_telephone?: string; telephone?: string;
};

type BackendRdv = {
    id: string; patient_id?: string; patient_nom: string;
    patient_telephone?: string; patient_email?: string;
    patient_date_naissance?: string;
    date_heure: string; motif: string;
    statut: "EN_ATTENTE" | "CONFIRME" | "ANNULE";
};

type ToastData = { type: "success" | "error"; message: string } | null;

interface CalendrierRDVProps {
    role: "medecin" | "assistant";
    sidebar: React.ReactNode;
    guard?: React.ComponentType<{ children: React.ReactNode }>;
    demandesHref: string;
}

function toLocalDate(dateStr: string): Date {
    return new Date(new Date(dateStr).toLocaleString("en-US", { timeZone: USER_TIMEZONE }));
}
function backendStatusToUi(s: BackendRdv["statut"]): Status {
    if (s === "CONFIRME") return "confirmed"; if (s === "ANNULE") return "canceled"; return "pending";
}
function uiStatusToBackend(s: Status): BackendRdv["statut"] {
    if (s === "confirmed") return "CONFIRME"; if (s === "canceled") return "ANNULE"; return "EN_ATTENTE";
}
function getWeekDays(base: Date): Date[] {
    const start = startOfWeek(base);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}
function mapBackendRdvToEvent(rdv: BackendRdv, weekDays: Date[]): RdvEvent | null {
    const localDate = toLocalDate(rdv.date_heure);
    const dayIndex = weekDays.findIndex(w => isSameDay(w, localDate));
    const startDecimal = localDate.getHours() + localDate.getMinutes() / 60;
    return {
        id: rdv.id, dayIndex: dayIndex === -1 ? 0 : dayIndex, date: localDate,
        start: startDecimal, duration: 1,
        title: rdv.patient_nom ?? "Patient", subtitle: rdv.motif ?? "",
        status: backendStatusToUi(rdv.statut),
        phone: rdv.patient_telephone, email: rdv.patient_email,
        date_naissance: rdv.patient_date_naissance,
    };
}

function computeSlots(heureDebut: string, heureFin: string, duree: number): string[] {
    if (!heureDebut || !heureFin || heureDebut >= heureFin) return [];
    const slots: string[] = [];
    const [sh, sm] = heureDebut.split(":").map(Number);
    const [eh, em] = heureFin.split(":").map(Number);
    let current = sh * 60 + sm;
    const end = eh * 60 + em;
    while (current + duree <= end) {
        const h = Math.floor(current / 60), m = current % 60;
        slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
        current += duree;
    }
    return slots;
}

// ─── Slot state helpers ───────────────────────────────────────────────────────
/** Créneau déjà pris : confirmé OU en attente */
function isSlotBooked(slotTime: string, rdvsOnDay: RdvEvent[]): boolean {
    const [sh, sm] = slotTime.split(":").map(Number);
    const slotMin = sh * 60 + sm;
    return rdvsOnDay
        .filter(e => e.status === "confirmed" || e.status === "pending")
        .some(e => {
            const eMin = Math.floor(e.start) * 60 + Math.round((e.start % 1) * 60);
            return eMin === slotMin;
        });
}

/** Créneau dans le passé — uniquement si c'est aujourd'hui */
function isSlotPast(slotTime: string, forDate: Date): boolean {
    if (!isSameDay(forDate, new Date())) return false;
    const now = new Date();
    const [sh, sm] = slotTime.split(":").map(Number);
    return sh * 60 + sm < now.getHours() * 60 + now.getMinutes();
}

// ─── Status style maps ────────────────────────────────────────────────────────
const STATUS_CARD: Record<Status, string> = {
    confirmed: "bg-green-50 border border-green-200",
    pending: "bg-orange-50 border border-orange-200",
    canceled: "bg-red-50 border border-red-200 opacity-70",
};
const STATUS_TEXT: Record<Status, string> = {
    confirmed: "text-green-700", pending: "text-orange-700", canceled: "text-red-500",
};
const STATUS_DOT: Record<Status, string> = {
    confirmed: "bg-green-500", pending: "bg-orange-400", canceled: "bg-red-400",
};
const STATUS_BADGE_BG: Record<Status, string> = {
    confirmed: "bg-green-100 text-green-700 border-green-200",
    pending: "bg-orange-100 text-orange-700 border-orange-200",
    canceled: "bg-red-100 text-red-700 border-red-200",
};
const STATUS_LABEL: Record<Status, string> = {
    confirmed: "Confirmé", pending: "En attente", canceled: "Annulé",
};

function StatusBadge({ status }: { status: Status }) {
    return <span className={`px-2 py-1 rounded-full text-xs border ${STATUS_BADGE_BG[status]}`}>{STATUS_LABEL[status]}</span>;
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ toast }: { toast: ToastData }) {
    if (!toast) return null;
    return (
        <div className={`fixed top-5 right-5 z-[100] flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-lg border ${toast.type === "success" ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"
            }`}>
            {toast.type === "success"
                ? <CheckCircle size={16} className="text-green-500 flex-shrink-0" />
                : <XCircle size={16} className="text-red-500 flex-shrink-0" />}
            <p className="text-sm font-medium">{toast.message}</p>
        </div>
    );
}

// ─── Delete Modal ─────────────────────────────────────────────────────────────
function DeleteModal({ title, onConfirm, onClose }: { title: string; onConfirm: () => void; onClose: () => void }) {
    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-100 w-[380px] p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-slate-800 text-base">Supprimer le rendez-vous</h3>
                    <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
                </div>
                <p className="text-sm text-slate-500 mb-6">
                    Êtes-vous sûr de vouloir supprimer le RDV de <span className="font-semibold text-slate-700">{title}</span> ?
                </p>
                <div className="flex gap-3">
                    <button onClick={onConfirm} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-semibold">
                        <Trash2 size={14} /> Supprimer
                    </button>
                    <button onClick={onClose} className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-600 text-sm hover:bg-slate-50">Annuler</button>
                </div>
            </div>
        </div>
    );
}

// ─── Event Modal ──────────────────────────────────────────────────────────────
function EventModal({ evt, onClose, onDelete, onStatusChange }: {
    evt: RdvEvent; onClose: () => void; onDelete: () => void; onStatusChange: (s: Status) => void;
}) {
    const [showDelete, setShowDelete] = useState(false);
    const h = Math.floor(evt.start), m = (evt.start - h) * 60;
    const timeStr = `${String(h).padStart(2, "0")}:${m === 0 ? "00" : "30"}`;
    return (
        <>
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
                <div className="bg-white rounded-xl shadow-2xl border border-slate-100 w-[420px] p-6">
                    <div className="flex items-center justify-between mb-5">
                        <h3 className="font-bold text-slate-800 text-base">Détail du rendez-vous</h3>
                        <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
                    </div>
                    <div className="mb-5 rounded-xl border border-slate-100 overflow-hidden divide-y divide-slate-100">
                        {[
                            { label: "Patient", value: evt.title }, { label: "Motif", value: evt.subtitle },
                            { label: "Date", value: format(evt.date, "EEEE dd MMMM yyyy") }, { label: "Heure", value: timeStr },
                            ...(evt.phone ? [{ label: "Téléphone", value: evt.phone }] : []),
                            ...(evt.email ? [{ label: "Email", value: evt.email }] : []),
                        ].map(row => (
                            <div key={row.label} className="flex items-center justify-between px-4 py-3">
                                <span className="text-sm text-slate-400">{row.label}</span>
                                <span className="text-sm font-semibold text-slate-700">{row.value}</span>
                            </div>
                        ))}
                        <div className="flex items-center justify-between px-4 py-3">
                            <span className="text-sm text-slate-400">Statut</span>
                            <select value={evt.status} onChange={e => onStatusChange(e.target.value as Status)}
                                className={`text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer focus:outline-none ${STATUS_BADGE_BG[evt.status]}`}>
                                <option value="confirmed">Confirmé</option>
                                <option value="pending">En attente</option>
                                <option value="canceled">Annulé</option>
                            </select>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={() => setShowDelete(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 text-sm font-semibold">
                            <Trash2 size={14} /> Supprimer
                        </button>
                        <button onClick={onClose} className="ml-auto px-4 py-2.5 rounded-lg border border-slate-200 text-slate-600 text-sm hover:bg-slate-50">Fermer</button>
                    </div>
                </div>
            </div>
            {showDelete && <DeleteModal title={evt.title} onClose={() => setShowDelete(false)}
                onConfirm={() => { onDelete(); setShowDelete(false); onClose(); }} />}
        </>
    );
}

// ─── New RDV Modal ────────────────────────────────────────────────────────────
function NewRdvModal({ prefillDate, prefillTime, prefillPatientId, patients, currentUserId, doctorId, role, onClose, onCreated, showToast }: {
    prefillDate: Date; prefillTime: string; prefillPatientId?: string;
    patients: PatientItem[]; currentUserId: string; doctorId: string;
    role: "medecin" | "assistant"; onClose: () => void;
    onCreated: () => Promise<void>; showToast: (t: "success" | "error", m: string) => void;
}) {
    const [patientId, setPatientId] = useState(prefillPatientId || "");
    const [motif, setMotif] = useState("");
    const [date, setDate] = useState(format(prefillDate, "yyyy-MM-dd"));
    const [time, setTime] = useState(prefillTime);
    const [duration, setDuration] = useState("1.0");
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const validate = () => {
        const e: Record<string, string> = {};
        if (!patientId) e.patient = "Le patient est requis.";
        if (!motif.trim()) e.motif = "Le motif est requis.";
        if (!time) { e.time = "L'heure est requise."; }
        else { const [h] = time.split(":").map(Number); if (h < START_HOUR || h >= 18) e.time = "L'heure doit être entre 08:00 et 18:00."; }
        setErrors(e); return Object.keys(e).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validate()) { showToast("error", "Veuillez corriger les erreurs."); return; }
        try {
            setSaving(true);
            const sel = patients.find(p => p.id === patientId);
            if (!sel) { showToast("error", "Patient introuvable."); return; }
            const [h, m] = time.split(":").map(Number);
            const dh = new Date(date + "T00:00:00"); dh.setHours(h, m, 0, 0);
            const nom = [sel.prenom, sel.nom].filter(Boolean).join(" ").trim() || "Patient inconnu";
            const tel = (sel.numero_telephone || sel.telephone || "").trim() || "N/A";
            const mail = (sel.email || "").trim() || "N/A";
            const p2 = (n: number) => String(n).padStart(2, "0");
            const dateStr = `${dh.getFullYear()}-${p2(dh.getMonth() + 1)}-${p2(dh.getDate())}T${p2(h)}:${p2(m)}:00`;
            const payload: Record<string, unknown> = {
                docteur_id: doctorId, patient_nom: nom, patient_telephone: tel,
                patient_email: mail, date_heure: dateStr, motif: motif.trim(), statut: "EN_ATTENTE",
            };
            if (sel.id) payload.patient_id = sel.id;
            if (role === "assistant" && currentUserId) payload.assistant_id = currentUserId;
            await rendezVousService.create(payload as any);
            await onCreated();
            showToast("success", `RDV pour ${sel.prenom} ${sel.nom} ajouté !`);
            onClose();
        } catch (err) { console.error(err); showToast("error", "Erreur lors de la création du rendez-vous."); }
        finally { setSaving(false); }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-100 w-[440px] p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-5">
                    <h3 className="font-bold text-slate-800 text-base">Nouveau Rendez-vous</h3>
                    <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm text-slate-600 mb-1">Patient</label>
                        <select value={patientId} onChange={e => { setPatientId(e.target.value); setErrors(p => ({ ...p, patient: "" })); }}
                            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.patient ? "border-red-400" : "border-slate-300"}`}>
                            <option value="">Sélectionner un patient</option>
                            {patients.map(p => <option key={p.id} value={p.id}>{p.prenom} {p.nom}</option>)}
                        </select>
                        {errors.patient && <p className="text-xs text-red-500 mt-1">{errors.patient}</p>}
                    </div>
                    <div>
                        <label className="block text-sm text-slate-600 mb-1">Motif</label>
                        <div className="relative">
                            <Stethoscope size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input type="text" placeholder="Ex: Consultation générale" value={motif}
                                onChange={e => { setMotif(e.target.value); setErrors(p => ({ ...p, motif: "" })); }}
                                className={`w-full pl-9 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.motif ? "border-red-400" : "border-slate-300"}`} />
                        </div>
                        {errors.motif && <p className="text-xs text-red-500 mt-1">{errors.motif}</p>}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-sm text-slate-600 mb-1">Date</label>
                            <input type="date" value={date} onChange={e => setDate(e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                        </div>
                        <div>
                            <label className="block text-sm text-slate-600 mb-1">Heure</label>
                            <input type="time" value={time} onChange={e => { setTime(e.target.value); setErrors(p => ({ ...p, time: "" })); }}
                                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.time ? "border-red-400" : "border-slate-300"}`} />
                            {errors.time && <p className="text-xs text-red-500 mt-1">{errors.time}</p>}
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm text-slate-600 mb-1">Durée prévue</label>
                        <select value={duration} onChange={e => setDuration(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                            <option value="0.5">30 minutes</option>
                            <option value="0.75">45 minutes</option>
                            <option value="1.0">1 heure</option>
                            <option value="1.5">1 heure 30</option>
                            <option value="2.0">2 heures</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-3 pt-2">
                        <button type="submit" disabled={saving}
                            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60">
                            <Plus size={15} /> {saving ? "Enregistrement..." : "Enregistrer"}
                        </button>
                        <button type="button" onClick={onClose}
                            className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm hover:bg-slate-50">Annuler</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

// ─── Week View ────────────────────────────────────────────────────────────────
function WeekView({ events, weekDays, weekLabel, prevWeek, nextWeek, filterStatus, setFilterStatus, onEventClick, onAddRdv }: {
    events: RdvEvent[]; weekDays: Date[]; weekLabel: string;
    prevWeek: () => void; nextWeek: () => void;
    filterStatus: Status | "all"; setFilterStatus: (s: Status | "all") => void;
    onEventClick: (evt: RdvEvent) => void; onAddRdv: (date: Date, time: string) => void;
}) {
    const visibleEvents = useMemo(() => filterStatus === "all" ? events : events.filter(e => e.status === filterStatus), [events, filterStatus]);
    const getStyle = (evt: RdvEvent) => ({ top: `${Math.max(0, (evt.start - START_HOUR) * HOUR_HEIGHT)}px`, height: `${Math.max(evt.duration * HOUR_HEIGHT - 4, 32)}px` });
    const handleGridClick = (e: React.MouseEvent<HTMLDivElement>, day: Date) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const clickedHour = START_HOUR + (e.clientY - rect.top) / HOUR_HEIGHT;
        const rounded = Math.floor(clickedHour * 2) / 2;
        const h = Math.floor(rounded), min = (rounded - h) * 60;
        onAddRdv(day, `${String(h).padStart(2, "0")}:${min === 0 ? "00" : "30"}`);
    };
    const filterOpts = [
        { label: "Tous", value: "all", cls: "bg-slate-100 text-slate-600 hover:bg-slate-200" },
        { label: "Confirmés", value: "confirmed", cls: "bg-green-100 text-green-700 hover:bg-green-200" },
        { label: "En attente", value: "pending", cls: "bg-orange-100 text-orange-700 hover:bg-orange-200" },
        { label: "Annulés", value: "canceled", cls: "bg-red-100 text-red-700 hover:bg-red-200" },
    ];
    return (
        <div className="flex flex-col h-full overflow-hidden">
            <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200 bg-white flex-shrink-0">
                <div className="flex items-center gap-3">
                    <button onClick={prevWeek} className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-50"><ChevronLeft size={15} /></button>
                    <span className="text-sm font-semibold text-slate-700 min-w-[200px] text-center">{weekLabel}</span>
                    <button onClick={nextWeek} className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-50"><ChevronRight size={15} /></button>
                </div>
                <div className="flex items-center gap-2">
                    {filterOpts.map(opt => (
                        <button key={opt.value} onClick={() => setFilterStatus(opt.value as any)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filterStatus === opt.value ? "ring-2 ring-blue-500 " + opt.cls : opt.cls}`}>
                            {opt.label}
                        </button>
                    ))}
                </div>
                <p className="text-xs text-slate-400">Cliquez sur une plage pour ajouter un RDV</p>
            </div>
            <div className="flex overflow-auto flex-1">
                <div className="w-16 flex-shrink-0">
                    <div style={{ height: 52 }} />
                    {HOURS.map(h => (
                        <div key={h} className="flex items-start justify-end pr-3 pt-1" style={{ height: HOUR_HEIGHT }}>
                            <span className="text-[10px] text-slate-300 font-semibold">{String(h).padStart(2, "0")}:00</span>
                        </div>
                    ))}
                </div>
                <div className="flex-1 grid" style={{ gridTemplateColumns: `repeat(${weekDays.length}, minmax(120px, 1fr))` }}>
                    {weekDays.map((day, di) => {
                        const tod = isToday(day);
                        const dayEvts = visibleEvents.filter(e => isSameDay(e.date, day)).sort((a, b) => a.start - b.start);
                        return (
                            <div key={di} className="border-r border-slate-100 last:border-r-0 overflow-hidden">
                                <div style={{ height: 52 }} className={`flex flex-col items-center justify-center border-b border-slate-100 flex-shrink-0 ${tod ? "bg-blue-50" : "bg-slate-50/50"}`}>
                                    <span className={`text-[10px] font-semibold uppercase tracking-wider ${tod ? "text-blue-600" : "text-slate-400"}`}>{format(day, "EEE")}</span>
                                    <span className={`text-base font-bold w-8 h-8 flex items-center justify-center rounded-full mt-0.5 ${tod ? "bg-blue-600 text-white" : "text-slate-700"}`}>{day.getDate()}</span>
                                </div>
                                <div className="relative cursor-pointer hover:bg-slate-50/50 transition-colors overflow-hidden"
                                    style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }} onClick={e => handleGridClick(e, day)}>
                                    {HOURS.map(h => <div key={h} className="absolute left-0 right-0 border-t border-slate-100" style={{ top: `${(h - START_HOUR) * HOUR_HEIGHT}px` }} />)}
                                    {HOURS.map(h => <div key={`half-${h}`} className="absolute left-0 right-0 border-t border-dashed border-slate-50" style={{ top: `${(h - START_HOUR) * HOUR_HEIGHT + HOUR_HEIGHT / 2}px` }} />)}
                                    {dayEvts.map(evt => (
                                        <div key={evt.id} onClick={e => { e.stopPropagation(); onEventClick(evt); }}
                                            className={`absolute left-1 right-1 rounded-lg px-2 py-1.5 cursor-pointer overflow-hidden hover:shadow-md transition-shadow ${STATUS_CARD[evt.status]}`}
                                            style={getStyle(evt)}>
                                            <p className={`text-[11px] font-bold truncate ${STATUS_TEXT[evt.status]}`}>{evt.title}</p>
                                            <p className="text-[10px] text-slate-500 truncate">{evt.subtitle}</p>
                                            <div className={`flex items-center gap-1 text-[10px] font-medium mt-0.5 ${STATUS_TEXT[evt.status]}`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[evt.status]}`} />{STATUS_LABEL[evt.status]}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

// ─── Disponibilités View ──────────────────────────────────────────────────────
function DisponibilitesView({ disponibilites, onAdd, onDelete, saving }: {
    disponibilites: Disponibilite[]; onAdd: (d: Omit<Disponibilite, "id" | "actif">) => Promise<void>;
    onDelete: (id: string) => Promise<void>; saving: boolean;
}) {
    const [newDispo, setNewDispo] = useState<Omit<Disponibilite, "id" | "actif">>({ jour_semaine: 0, heure_debut: "08:00", heure_fin: "17:00", duree_consultation: 30 });
    const [localError, setLocalError] = useState("");
    const handleAdd = async () => {
        if (!newDispo.heure_debut || !newDispo.heure_fin) { setLocalError("Veuillez remplir les heures."); return; }
        if (newDispo.heure_debut >= newDispo.heure_fin) { setLocalError("L'heure de début doit être avant la fin."); return; }
        setLocalError(""); await onAdd(newDispo);
    };
    const disposByJour = JOURS.map((jour, index) => ({ jour, index, dispos: disponibilites.filter(d => d.jour_semaine === index) }));
    const slots = computeSlots(newDispo.heure_debut, newDispo.heure_fin, newDispo.duree_consultation);
    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="grid grid-cols-3 gap-6">
                <div className="col-span-1">
                    <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 sticky top-6">
                        <div className="flex items-center gap-2 mb-5">
                            <div className="w-1 h-5 rounded-full bg-blue-600" />
                            <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2"><Plus size={15} className="text-blue-600" /> Ajouter une plage</h2>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">Jour de la semaine</label>
                                <select className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                                    value={newDispo.jour_semaine} onChange={e => setNewDispo({ ...newDispo, jour_semaine: parseInt(e.target.value) })}>
                                    {JOURS.map((j, i) => <option key={j} value={i}>{j}</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Heure début</label>
                                    <input type="time" className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                                        value={newDispo.heure_debut} onChange={e => { setNewDispo({ ...newDispo, heure_debut: e.target.value }); setLocalError(""); }} />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Heure fin</label>
                                    <input type="time" className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                                        value={newDispo.heure_fin} onChange={e => { setNewDispo({ ...newDispo, heure_fin: e.target.value }); setLocalError(""); }} />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">Durée par consultation</label>
                                <select className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                                    value={newDispo.duree_consultation} onChange={e => setNewDispo({ ...newDispo, duree_consultation: parseInt(e.target.value) })}>
                                    <option value={15}>15 minutes</option><option value={20}>20 minutes</option>
                                    <option value={30}>30 minutes</option><option value={45}>45 minutes</option><option value={60}>1 heure</option>
                                </select>
                            </div>
                            {localError && <p className="text-xs text-red-500 flex items-center gap-1"><XCircle size={11} /> {localError}</p>}
                            {slots.length > 0 && (
                                <div className="p-3 rounded-xl bg-blue-50 border border-blue-100">
                                    <p className="text-xs font-semibold text-blue-600 mb-2 flex items-center gap-1"><Clock size={12} /> Aperçu — {slots.length} créneau{slots.length > 1 ? "x" : ""}</p>
                                    <div className="flex flex-wrap gap-1">
                                        {slots.map(s => <span key={s} className="px-2 py-0.5 bg-white rounded-lg text-xs font-medium text-blue-600 border border-blue-100">{s}</span>)}
                                    </div>
                                </div>
                            )}
                            <button onClick={handleAdd} disabled={saving}
                                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-60">
                                {saving ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Ajout...</> : <><Save size={15} /> Ajouter cette plage</>}
                            </button>
                        </div>
                    </div>
                </div>
                <div className="col-span-2 space-y-3">
                    {disposByJour.map(({ jour, dispos }) => (
                        <div key={jour} className={`bg-white rounded-xl shadow-sm border border-slate-100 p-5 transition-opacity ${dispos.length === 0 ? "opacity-60" : ""}`}>
                            <div className="flex items-center gap-3 mb-3">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${dispos.length > 0 ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-400"}`}>{jour.slice(0, 2)}</div>
                                <div>
                                    <p className="font-semibold text-slate-800 text-sm">{jour}</p>
                                    <p className="text-xs text-slate-400">{dispos.length === 0 ? "Aucune disponibilité" : `${dispos.length} plage${dispos.length > 1 ? "s" : ""} horaire${dispos.length > 1 ? "s" : ""}`}</p>
                                </div>
                            </div>
                            {dispos.length > 0 ? (
                                <div className="space-y-2">
                                    {dispos.map(d => {
                                        const slotCount = computeSlots(d.heure_debut, d.heure_fin, d.duree_consultation).length;
                                        return (
                                            <div key={d.id} className="flex items-center justify-between px-4 py-3 rounded-xl bg-blue-50 border border-blue-100">
                                                <div className="flex items-center gap-3">
                                                    <Clock size={14} className="text-blue-600" />
                                                    <div>
                                                        <p className="text-sm font-semibold text-slate-800">{d.heure_debut} — {d.heure_fin}</p>
                                                        <p className="text-xs text-slate-500">Consultation de {d.duree_consultation} min</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-xs font-medium text-blue-600 bg-white px-2 py-1 rounded-lg border border-blue-100">{slotCount} créneau{slotCount > 1 ? "x" : ""}</span>
                                                    <button onClick={() => d.id && onDelete(d.id)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"><Trash2 size={14} /></button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-dashed border-slate-200">
                                    <p className="text-xs text-slate-400 italic">Pas de consultation ce jour — ajoutez une plage horaire</p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// ─── SlotGrid — grille créneaux avec états ────────────────────────────────────
function SlotGrid({ disponibilites, rdvsOnDay, selectedDate, onSlotClick }: {
    disponibilites: Disponibilite[]; rdvsOnDay: RdvEvent[];
    selectedDate: Date; onSlotClick: (time: string) => void;
}) {
    const dow = selectedDate.getDay();
    const jouridx = dow === 0 ? 6 : dow - 1;
    const dayDispos = disponibilites.filter(d => d.jour_semaine === jouridx);
    if (dayDispos.length === 0) return null;

    const allSlots = dayDispos.flatMap(d => computeSlots(d.heure_debut, d.heure_fin, d.duree_consultation));

    return (
        <div className="mb-5 p-4 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs font-semibold text-slate-500 mb-3 flex items-center gap-1.5"><Clock size={12} /> Créneaux du jour</p>
            <div className="flex flex-wrap gap-2">
                {allSlots.map(time => {
                    const booked = isSlotBooked(time, rdvsOnDay);
                    const past = isSlotPast(time, selectedDate);
                    const blocked = booked || past;
                    return (
                        <button key={time} disabled={blocked}
                            onClick={() => { if (!blocked) onSlotClick(time); }}
                            title={past ? "Créneau passé" : booked ? "Déjà réservé (confirmé ou en attente)" : `Ajouter RDV à ${time}`}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${past
                                ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through"
                                : booked
                                    ? "bg-red-50 text-red-400 border-red-200 cursor-not-allowed line-through"
                                    : "bg-white text-green-700 border-green-200 hover:bg-green-50 hover:border-green-400 cursor-pointer"
                                }`}>
                            {time}
                            {past && <span className="ml-1 text-[10px]">Passé</span>}
                            {!past && booked && <span className="ml-1 text-[10px]">Pris</span>}
                        </button>
                    );
                })}
            </div>
            <div className="flex items-center gap-4 mt-3 pt-3 border-t border-slate-200">
                <span className="flex items-center gap-1 text-[10px] text-slate-400"><span className="w-2 h-2 rounded bg-green-200" /> Libre</span>
                <span className="flex items-center gap-1 text-[10px] text-slate-400"><span className="w-2 h-2 rounded bg-red-200" /> Réservé</span>
                <span className="flex items-center gap-1 text-[10px] text-slate-400"><span className="w-2 h-2 rounded bg-slate-200" /> Passé</span>
            </div>
        </div>
    );
}

// ─── Inner Component ──────────────────────────────────────────────────────────
function CalendrierRDVInner({ role, sidebar, guard: Guard, demandesHref }: CalendrierRDVProps) {
    const [viewMode, setViewMode] = useState<ViewMode>("agenda");
    const [events, setEvents] = useState<RdvEvent[]>([]);
    const [patients, setPatients] = useState<PatientItem[]>([]);
    const [currentUserId, setCurrentUserId] = useState("");
    const [doctorId, setDoctorId] = useState("");
    const [doctorProfil, setDoctorProfil] = useState<{ nom: string; prenom: string; specialite?: string } | null>(null);
    const [disponibilites, setDisponibilites] = useState<Disponibilite[]>([]);
    const [savingDispo, setSavingDispo] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [prefillDate, setPrefillDate] = useState(new Date());
    const [prefillTime, setPrefillTime] = useState("09:00");
    const [selectedEvt, setSelectedEvt] = useState<RdvEvent | null>(null);
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [weekBase, setWeekBase] = useState(new Date());
    const weekDays = useMemo(() => getWeekDays(weekBase), [weekBase]);
    const weekLabel = `${weekDays[0].getDate()} – ${weekDays[6].getDate()} ${format(weekBase, "MMMM yyyy")}`;
    const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
    const [filterStatus, setFilterStatus] = useState<Status | "all">("all");
    const [toast, setToast] = useState<ToastData>(null);
    const searchParams = useSearchParams();

    const showToast = (type: "success" | "error", message: string) => { setToast({ type, message }); setTimeout(() => setToast(null), 3500); };

    const loadEvents = async (docteurId: string) => {
        try {
            const rdvRes = await rendezVousService.getByDoctor(docteurId);
            const items: BackendRdv[] = Array.isArray(rdvRes?.items) ? rdvRes.items : [];
            const allWeekDays = getWeekDays(weekBase);
            setEvents(items.map(rdv => mapBackendRdvToEvent(rdv, allWeekDays)).filter(Boolean) as RdvEvent[]);
        } catch (err) { console.error(err); showToast("error", "Erreur lors du chargement des rendez-vous."); }
    };

    const loadDisponibilites = async (docteurId: string) => {
        try {
            const res = await api.get(`/disponibilites/docteur/${docteurId}`);
            setDisponibilites(Array.isArray(res.data) ? res.data : []);
        } catch (err) { console.error(err); }
    };

    useEffect(() => {
        const fetchData = async () => {
            try {
                const user = JSON.parse(localStorage.getItem("user") || "{}");
                if (!user?.user_id) return;
                setCurrentUserId(user.user_id);
                let resolvedDoctorId = "";
                if (role === "assistant") {
                    const profil = await assistantService.getProfil(user.user_id);
                    if (!profil?.doctor_related_id) return;
                    resolvedDoctorId = profil.doctor_related_id;
                    try { const dp = await docteurService.getProfil(profil.doctor_related_id); setDoctorProfil(dp); } catch { setDoctorProfil(null); }
                } else { resolvedDoctorId = user.user_id; }
                setDoctorId(resolvedDoctorId);
                const pRes = await patientService.getPatientsByDoctor(resolvedDoctorId);
                setPatients(Array.isArray(pRes) ? pRes : []);
                const pid = searchParams.get("patient_id");
                if (pid) { setPrefillDate(new Date()); setPrefillTime("09:00"); setShowModal(true); }
                await loadEvents(resolvedDoctorId);
                if (role === "medecin") await loadDisponibilites(resolvedDoctorId);
            } catch (err) { console.error(err); showToast("error", "Erreur lors du chargement des données."); }
        };
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [weekBase, role]);

    const handleAddDispo = async (d: Omit<Disponibilite, "id" | "actif">) => {
        setSavingDispo(true);
        try { const res = await api.post(`/disponibilites/docteur/${doctorId}`, d); setDisponibilites(prev => [...prev, res.data]); showToast("success", "Disponibilité ajoutée !"); }
        catch { showToast("error", "Erreur lors de l'ajout."); }
        finally { setSavingDispo(false); }
    };

    const handleDeleteDispo = async (id: string) => {
        try { await api.delete(`/disponibilites/${id}`); setDisponibilites(prev => prev.filter(d => d.id !== id)); showToast("success", "Disponibilité supprimée."); }
        catch { showToast("error", "Erreur lors de la suppression."); }
    };

    const handleDelete = async (id: string) => {
        try { await rendezVousService.delete(id); setEvents(prev => prev.filter(e => e.id !== id)); showToast("success", "RDV supprimé."); }
        catch (err) { console.error(err); showToast("error", "Erreur lors de la suppression."); }
    };

    const handleStatusChange = async (id: string, status: Status) => {
        try {
            await rendezVousService.updateStatut(id, uiStatusToBackend(status));
            setEvents(prev => prev.map(e => e.id === id ? { ...e, status } : e));
            setSelectedEvt(prev => prev?.id === id ? { ...prev, status } : prev);
            showToast("success", "Statut mis à jour.");
        } catch (err) { console.error(err); showToast("error", "Erreur lors de la mise à jour."); }
    };

    // ── Tous les RDVs du jour sélectionné (pour bloquer créneaux confirmés + en attente)
    const rdvsOnSelectedDay = events.filter(e => isSameDay(e.date, selectedDate));
    const todayAppointments = events.filter(e => isSameDay(e.date, selectedDate) && e.status === "confirmed").sort((a, b) => a.start - b.start);
    const pendingEvents = events.filter(e => e.status === "pending");
    const filteredHistory = [...events].filter(e => statusFilter === "all" || e.status === statusFilter).sort((a, b) => b.date.getTime() - a.date.getTime());

    const monthStart = startOfMonth(currentMonth), monthEnd = endOfMonth(currentMonth);
    const daysInMonth = eachDayOfInterval(monthStart, monthEnd);
    const firstDay = monthStart.getDay(), paddingDays = firstDay === 0 ? 6 : firstDay - 1;

    const hasDispo = (d: Date) => { const dow = d.getDay(); const j = dow === 0 ? 6 : dow - 1; return disponibilites.some(dispo => dispo.jour_semaine === j); };
    const hasAppointments = (d: Date) => events.some(e => isSameDay(e.date, d) && e.status === "confirmed");
    const hasPending = (d: Date) => events.some(e => isSameDay(e.date, d) && e.status === "pending");

    const stats = {
        confirmed: events.filter(e => e.status === "confirmed").length,
        pending: pendingEvents.length,
        canceled: events.filter(e => e.status === "canceled").length,
        dispos: disponibilites.length,
    };

    const tabs: any[] = [
        { id: "agenda", label: "Agenda", icon: <Calendar className="w-4 h-4" /> },
        { id: "week", label: "Vue semaine", icon: <CalendarDays className="w-4 h-4" /> },
        { id: "demandes", label: "Demandes", icon: <BellRing className="w-4 h-4" />, badge: stats.pending },
        { id: "history", label: "Historique", icon: <History className="w-4 h-4" /> },
        ...(role === "medecin" ? [{ id: "disponibilites", label: "Disponibilités", icon: <Settings2 className="w-4 h-4" /> }] : []),
    ];

    const content = (
        <div className="flex min-h-screen bg-slate-50">
            {sidebar}
            <Toast toast={toast} />
            <main className="ml-60 flex-1 flex flex-col h-screen overflow-hidden">

                {/* Header */}
                <div className="px-6 py-5 border-b border-slate-200 bg-white flex-shrink-0">
                    <div className="flex items-center justify-between mb-5">
                        <div>
                            <h1 className="text-2xl text-slate-900">Agenda Médical</h1>
                            <p className="text-slate-500 text-sm mt-0.5">Gestion des rendez-vous et disponibilités</p>
                        </div>
                        <div className="flex items-center gap-3">
                            {role === "assistant" && doctorProfil && (
                                <div className="flex items-center gap-2 bg-blue-50 px-3 py-2 rounded-xl">
                                    <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold text-white">
                                        {(doctorProfil.prenom?.[0] ?? "").toUpperCase()}{(doctorProfil.nom?.[0] ?? "").toUpperCase()}
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800 leading-none">Dr. {doctorProfil.prenom} {doctorProfil.nom}</p>
                                        {doctorProfil.specialite && <p className="text-[10px] text-slate-400">{doctorProfil.specialite}</p>}
                                    </div>
                                </div>
                            )}
                            <button onClick={() => setViewMode("demandes")}
                                className="relative flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 transition-colors">
                                <BellRing size={13} /> Demandes
                                {stats.pending > 0 && <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">{stats.pending}</span>}
                            </button>
                            <button onClick={() => { setPrefillDate(selectedDate); setPrefillTime("09:00"); setShowModal(true); }}
                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium">
                                <Plus className="w-4 h-4" /> Nouveau RDV
                            </button>
                            <NotificationPanel />
                        </div>
                    </div>
                    <div className="flex gap-2 bg-slate-100 p-1 rounded-lg w-fit">
                        {tabs.map((tab: any) => (
                            <button key={tab.id} onClick={() => setViewMode(tab.id)}
                                className={`relative px-5 py-2 rounded-md transition-all flex items-center gap-2 text-sm ${viewMode === tab.id ? "bg-white text-blue-600 shadow-sm font-semibold" : "text-slate-600 hover:bg-slate-200"}`}>
                                {tab.icon} {tab.label}
                                {tab.badge != null && tab.badge > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">{tab.badge}</span>}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 overflow-auto">

                    {/* AGENDA */}
                    {viewMode === "agenda" && (
                        <div className="p-6 max-w-7xl mx-auto">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                <div className="lg:col-span-2 space-y-6">

                                    {/* Calendrier */}
                                    <div className="bg-white rounded-xl shadow-sm p-6">
                                        <div className="flex items-center justify-between mb-6">
                                            <h2 className="text-xl text-slate-900 capitalize">{format(currentMonth, "MMMM yyyy")}</h2>
                                            <div className="flex gap-2">
                                                <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="px-3 py-1 border border-slate-300 rounded-lg hover:bg-slate-50">←</button>
                                                <button onClick={() => { setCurrentMonth(new Date()); setSelectedDate(new Date()); }} className="px-3 py-1 border border-slate-300 rounded-lg hover:bg-slate-50 text-sm">Aujourd'hui</button>
                                                <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="px-3 py-1 border border-slate-300 rounded-lg hover:bg-slate-50">→</button>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-7 gap-2">
                                            {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map(d => <div key={d} className="text-center text-sm text-slate-500 py-2">{d}</div>)}
                                            {Array.from({ length: paddingDays }).map((_, i) => <div key={`pad-${i}`} className="aspect-square" />)}
                                            {daysInMonth.map(d => {
                                                const sel = isSameDay(d, selectedDate), tod = isToday(d);
                                                const conf = hasAppointments(d), pend = hasPending(d), disp = hasDispo(d);
                                                return (
                                                    <button key={d.toISOString()} onClick={() => setSelectedDate(d)}
                                                        className={`aspect-square p-2 rounded-lg text-center transition-all relative ${sel ? "bg-blue-600 text-white shadow-md" : tod ? "bg-blue-50 text-blue-600 border-2 border-blue-600" : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                                                            }`}>
                                                        <span className="text-sm">{d.getDate()}</span>
                                                        <div className="flex gap-0.5 justify-center mt-0.5">
                                                            {conf && <span className={`w-1 h-1 rounded-full ${sel ? "bg-blue-200" : "bg-blue-500"}`} />}
                                                            {pend && <span className={`w-1 h-1 rounded-full ${sel ? "bg-orange-200" : "bg-orange-400"}`} />}
                                                            {disp && !conf && !pend && <span className={`w-1 h-1 rounded-full ${sel ? "bg-green-200" : "bg-green-400"}`} />}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <div className="flex items-center gap-4 mt-4 pt-4 border-t border-slate-100">
                                            <span className="flex items-center gap-1.5 text-xs text-slate-400"><span className="w-2 h-2 rounded-full bg-blue-500" /> RDV confirmé</span>
                                            <span className="flex items-center gap-1.5 text-xs text-slate-400"><span className="w-2 h-2 rounded-full bg-orange-400" /> En attente</span>
                                            {role === "medecin" && <span className="flex items-center gap-1.5 text-xs text-slate-400"><span className="w-2 h-2 rounded-full bg-green-400" /> Disponible</span>}
                                        </div>
                                    </div>

                                    {/* Jour sélectionné */}
                                    <div className="bg-white rounded-xl shadow-sm p-6">
                                        <div className="flex items-center justify-between mb-4">
                                            <h2 className="flex items-center gap-2 text-slate-900"><Calendar className="w-5 h-5" /> {format(selectedDate, "EEEE dd MMMM yyyy")}</h2>
                                            <button onClick={() => { setPrefillDate(selectedDate); setPrefillTime("09:00"); setShowModal(true); }}
                                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                                                <Plus className="w-4 h-4" /> Ajouter
                                            </button>
                                        </div>

                                        {/* ✅ Créneaux : passé=gris / réservé(confirmé+attente)=rouge / libre=vert */}
                                        <SlotGrid
                                            disponibilites={disponibilites}
                                            rdvsOnDay={rdvsOnSelectedDay}
                                            selectedDate={selectedDate}
                                            onSlotClick={time => { setPrefillDate(selectedDate); setPrefillTime(time); setShowModal(true); }}
                                        />

                                        <div className="space-y-3">
                                            {todayAppointments.length === 0 ? (
                                                <div className="text-center py-12 text-slate-400">
                                                    <Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
                                                    <p>Aucun rendez-vous confirmé pour cette date</p>
                                                </div>
                                            ) : (
                                                todayAppointments.map(evt => (
                                                    <div key={evt.id} onClick={() => setSelectedEvt(evt)}
                                                        className="border border-slate-200 rounded-lg p-4 hover:border-blue-300 transition-colors cursor-pointer">
                                                        <div className="flex items-start justify-between mb-3">
                                                            <div className="flex items-start gap-3">
                                                                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0"><User className="w-5 h-5 text-blue-600" /></div>
                                                                <div>
                                                                    <p className="text-slate-900 font-medium">{evt.title}</p>
                                                                    <p className="text-sm text-slate-500 flex items-center gap-1 mt-1">
                                                                        <Clock className="w-3 h-3" />{String(Math.floor(evt.start)).padStart(2, "0")}:{evt.start % 1 === 0 ? "00" : "30"}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <StatusBadge status={evt.status} />
                                                                <button onClick={e => { e.stopPropagation(); handleStatusChange(evt.id, "canceled"); }} className="flex items-center gap-1 px-3 py-1 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"><X className="w-4 h-4" /> Annuler</button>
                                                                <button onClick={e => { e.stopPropagation(); handleDelete(evt.id); }} className="flex items-center gap-1 px-2 py-1 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                                                            </div>
                                                        </div>
                                                        <div className="ml-13 space-y-1">
                                                            <p className="text-sm text-slate-600"><span className="text-slate-400">Motif: </span>{evt.subtitle}</p>
                                                            {evt.phone && <p className="text-sm text-slate-600 flex items-center gap-2"><Phone className="w-3 h-3" />{evt.phone}</p>}
                                                            {evt.email && <p className="text-sm text-slate-600 flex items-center gap-2"><Mail className="w-3 h-3" />{evt.email}</p>}
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Sidebar droite */}
                                <div className="space-y-6">
                                    <div className="bg-white rounded-xl shadow-sm p-6">
                                        <h2 className="flex items-center gap-2 mb-4 text-slate-900"><Clock className="w-5 h-5" /> En attente ({pendingEvents.length})</h2>
                                        <div className="space-y-3">
                                            {pendingEvents.length === 0 ? (
                                                <p className="text-sm text-slate-400 text-center py-8">Aucune demande en attente</p>
                                            ) : (
                                                pendingEvents.map(evt => (
                                                    <div key={evt.id} className="border border-orange-200 bg-orange-50 rounded-lg p-3">
                                                        <div className="flex items-start gap-2 mb-2">
                                                            <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0"><User className="w-4 h-4 text-orange-600" /></div>
                                                            <div className="flex-1 min-w-0">
                                                                <p className="text-sm text-slate-900 font-medium">{evt.title}</p>
                                                                <p className="text-xs text-slate-500 mt-0.5">{format(evt.date, "dd/MM/yyyy")} à {String(Math.floor(evt.start)).padStart(2, "0")}:{evt.start % 1 === 0 ? "00" : "30"}</p>
                                                                <p className="text-xs text-slate-600 mt-1">{evt.subtitle}</p>
                                                                {evt.phone && <p className="text-xs text-slate-500 mt-0.5">📞 {evt.phone}</p>}
                                                                {evt.date_naissance && <p className="text-xs text-slate-500 mt-0.5">🎂 {new Date(evt.date_naissance).toLocaleDateString("fr-FR")}</p>}
                                                            </div>
                                                        </div>
                                                        <div className="flex gap-2 mt-3">
                                                            <button onClick={() => handleStatusChange(evt.id, "confirmed")} className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs bg-green-600 text-white rounded hover:bg-green-700"><Check className="w-3 h-3" /> Confirmer</button>
                                                            <button onClick={() => handleStatusChange(evt.id, "canceled")} className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs bg-red-600 text-white rounded hover:bg-red-700"><X className="w-3 h-3" /> Refuser</button>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                    <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl shadow-sm p-6 text-white">
                                        <h3 className="text-lg mb-4">Aujourd'hui</h3>
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between"><span className="text-blue-100">RDV confirmés</span><span className="text-2xl">{events.filter(e => isSameDay(e.date, new Date()) && e.status === "confirmed").length}</span></div>
                                            <div className="flex items-center justify-between"><span className="text-blue-100">En attente</span><span className="text-2xl">{stats.pending}</span></div>
                                            <div className="flex items-center justify-between"><span className="text-blue-100">Ce mois</span><span className="text-2xl">{events.filter(e => e.date.getMonth() === currentMonth.getMonth() && e.date.getFullYear() === currentMonth.getFullYear()).length}</span></div>
                                            {role === "medecin" && <div className="flex items-center justify-between pt-2 border-t border-blue-500"><span className="text-blue-100">Plages horaires</span><span className="text-2xl">{stats.dispos}</span></div>}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* WEEK */}
                    {viewMode === "week" && (
                        <WeekView events={events} weekDays={weekDays} weekLabel={weekLabel}
                            prevWeek={() => setWeekBase(b => addDays(b, -7))} nextWeek={() => setWeekBase(b => addDays(b, 7))}
                            filterStatus={filterStatus} setFilterStatus={setFilterStatus}
                            onEventClick={setSelectedEvt}
                            onAddRdv={(date, time) => { setPrefillDate(date); setPrefillTime(time); setShowModal(true); }} />
                    )}

                    {/* DEMANDES */}
                    {viewMode === "demandes" && (
                        <div className="p-6 max-w-4xl mx-auto">
                            <div className="mb-5">
                                <h2 className="text-xl font-semibold text-slate-900 flex items-center gap-2"><BellRing className="w-5 h-5 text-orange-500" /> Demandes en attente</h2>
                                <p className="text-sm text-slate-500 mt-0.5">{pendingEvents.length === 0 ? "Aucune demande en attente" : `${pendingEvents.length} demande${pendingEvents.length > 1 ? "s" : ""} à traiter`}</p>
                            </div>
                            {pendingEvents.length === 0 ? (
                                <div className="bg-white rounded-xl shadow-sm p-16 text-center text-slate-400"><BellRing className="w-12 h-12 mx-auto mb-3 opacity-30" /><p className="font-medium">Aucune demande en attente</p></div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {[...pendingEvents].sort((a, b) => a.date.getTime() - b.date.getTime()).map(evt => (
                                        <div key={evt.id} className="bg-white rounded-xl shadow-sm border border-orange-100 p-5 hover:shadow-md transition-shadow">
                                            <div className="flex items-start gap-3 mb-4">
                                                <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0"><User className="w-5 h-5 text-orange-600" /></div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-semibold text-slate-900 truncate">{evt.title}</p>
                                                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1"><Clock className="w-3 h-3" />{format(evt.date, "EEEE dd MMMM yyyy")} à {String(Math.floor(evt.start)).padStart(2, "0")}:{evt.start % 1 === 0 ? "00" : "30"}</p>
                                                </div>
                                                <span className="px-2 py-1 rounded-full text-xs border bg-orange-100 text-orange-700 border-orange-200 flex-shrink-0">En attente</span>
                                            </div>

                                            <div className="space-y-1.5 mb-4 pl-1">
                                                <p className="text-sm text-slate-600"><span className="text-slate-400">Motif : </span>{evt.subtitle}</p>
                                                {evt.phone && <p className="text-sm text-slate-600 flex items-center gap-1.5"><Phone className="w-3 h-3 text-slate-400" /> {evt.phone}</p>}
                                                {evt.email && <p className="text-sm text-slate-600 flex items-center gap-1.5"><Mail className="w-3 h-3 text-slate-400" /> {evt.email}</p>}
                                                {(evt as any).date_naissance && (
                                                    <p className="text-sm text-slate-600 flex items-center gap-1.5">
                                                        <User className="w-3 h-3 text-slate-400" /> Né(e) le : {new Date((evt as any).date_naissance).toLocaleDateString("fr-FR")}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="flex gap-2 pt-3 border-t border-slate-100">
                                                <button onClick={() => handleStatusChange(evt.id, "confirmed")} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-semibold"><Check className="w-4 h-4" /> Confirmer</button>
                                                <button onClick={() => handleStatusChange(evt.id, "canceled")} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-semibold"><X className="w-4 h-4" /> Refuser</button>
                                                <button onClick={() => handleDelete(evt.id)} className="w-9 flex items-center justify-center py-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"><Trash2 className="w-4 h-4" /></button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* HISTORIQUE */}
                    {viewMode === "history" && (
                        <div className="p-6 max-w-5xl mx-auto">
                            <div className="bg-white rounded-xl shadow-sm p-6">
                                <div className="flex items-center justify-between mb-6">
                                    <h2 className="flex items-center gap-2 text-slate-900 text-xl"><History className="w-5 h-5" /> Historique des rendez-vous</h2>
                                    <div className="flex items-center gap-2">
                                        <Filter className="w-4 h-4 text-slate-500" />
                                        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)}
                                            className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
                                            <option value="all">Tous les statuts</option>
                                            <option value="confirmed">Confirmés</option>
                                            <option value="pending">En attente</option>
                                            <option value="canceled">Annulés</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    {filteredHistory.length === 0 ? (
                                        <div className="text-center py-12 text-slate-400"><History className="w-12 h-12 mx-auto mb-3 opacity-50" /><p>Aucun rendez-vous trouvé</p></div>
                                    ) : (
                                        filteredHistory.map(evt => (
                                            <div key={evt.id} className="border border-slate-200 rounded-lg p-4 hover:border-blue-300 transition-colors">
                                                <div className="flex items-start justify-between mb-3">
                                                    <div className="flex items-start gap-3">
                                                        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0"><User className="w-5 h-5 text-blue-600" /></div>
                                                        <div>
                                                            <p className="text-slate-900 font-medium">{evt.title}</p>
                                                            <p className="text-sm text-slate-500 flex items-center gap-1 mt-1"><Calendar className="w-3 h-3" />{format(evt.date, "dd MMMM yyyy")} à {String(Math.floor(evt.start)).padStart(2, "0")}:{evt.start % 1 === 0 ? "00" : "30"}</p>
                                                        </div>
                                                    </div>
                                                    <StatusBadge status={evt.status} />
                                                </div>
                                                <div className="ml-13 space-y-1">
                                                    <p className="text-sm text-slate-600"><span className="text-slate-400">Motif: </span>{evt.subtitle}</p>
                                                    {evt.phone && <p className="text-sm text-slate-600 flex items-center gap-2"><Phone className="w-3 h-3" />{evt.phone}</p>}
                                                    {evt.email && <p className="text-sm text-slate-600 flex items-center gap-2"><Mail className="w-3 h-3" />{evt.email}</p>}
                                                </div>
                                                {evt.status === "pending" && (
                                                    <div className="flex gap-2 mt-4">
                                                        <button onClick={() => handleStatusChange(evt.id, "confirmed")} className="flex items-center gap-1 px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700"><Check className="w-4 h-4" /> Confirmer</button>
                                                        <button onClick={() => handleStatusChange(evt.id, "canceled")} className="flex items-center gap-1 px-3 py-1.5 text-sm bg-red-600 text-white rounded hover:bg-red-700"><X className="w-4 h-4" /> Refuser</button>
                                                    </div>
                                                )}
                                            </div>
                                        ))
                                    )}
                                </div>
                                <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-200">
                                    <div className="text-center"><div className="text-2xl text-green-600">{events.filter(e => e.status === "confirmed").length}</div><div className="text-sm text-slate-500 mt-1">Confirmés</div></div>
                                    <div className="text-center"><div className="text-2xl text-orange-600">{events.filter(e => e.status === "pending").length}</div><div className="text-sm text-slate-500 mt-1">En attente</div></div>
                                    <div className="text-center"><div className="text-2xl text-red-600">{events.filter(e => e.status === "canceled").length}</div><div className="text-sm text-slate-500 mt-1">Annulés</div></div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* DISPONIBILITÉS */}
                    {viewMode === "disponibilites" && role === "medecin" && (
                        <DisponibilitesView disponibilites={disponibilites} onAdd={handleAddDispo} onDelete={handleDeleteDispo} saving={savingDispo} />
                    )}
                </div>
            </main>

            <MessagesPanel />

            {showModal && (
                <NewRdvModal prefillDate={prefillDate} prefillTime={prefillTime}
                    prefillPatientId={searchParams.get("patient_id") || ""}
                    patients={patients} currentUserId={currentUserId} doctorId={doctorId} role={role}
                    onClose={() => setShowModal(false)}
                    onCreated={async () => { if (doctorId) await loadEvents(doctorId); }}
                    showToast={showToast} />
            )}
            {selectedEvt && (
                <EventModal evt={selectedEvt} onClose={() => setSelectedEvt(null)}
                    onDelete={() => handleDelete(selectedEvt.id)}
                    onStatusChange={s => handleStatusChange(selectedEvt.id, s)} />
            )}
        </div>
    );

    return Guard ? <Guard>{content}</Guard> : content;
}

export default function CalendrierRDV(props: CalendrierRDVProps) {
    return (
        <Suspense fallback={<div className="flex items-center justify-center h-screen text-slate-400 text-sm">Chargement...</div>}>
            <CalendrierRDVInner {...props} />
        </Suspense>
    );
}