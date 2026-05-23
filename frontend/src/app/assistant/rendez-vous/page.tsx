"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import NotificationPanel from "@/components/ui/NotificationPanel";
import AssistantGuard from "@/components/guards/AssistantGuard";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  XCircle,
  X,
  Stethoscope,
  Trash2,
  Filter,
  CheckCircle,
  BellRing,
} from "lucide-react";
import MessagesPanel from "@/components/ui/MessagesPanel";
import { assistantService } from "@/services/assistant.service";
import { rendezVousService } from "@/services/rendezVous.service";
import { patientService } from "@/services/patient.service";
import docteurService from "@/services/docteurService";

// ─── Constants ────────────────────────────────────────────────────────────────
const HOURS = Array.from({ length: 10 }, (_, i) => i + 8);
const START_HOUR = 8;
const HOUR_HEIGHT = 80;

// ─── Timezone (auto-detected from user's browser/OS) ─────────────────────────
const USER_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

type Status = "confirmed" | "pending" | "canceled";

type RdvEvent = {
  id: string;
  dayIndex: number;
  start: number;
  duration: number;
  title: string;
  subtitle: string;
  status: Status;
};

type PatientItem = {
  id: string;
  nom: string;
  prenom: string;
  email?: string;
  numero_telephone?: string;
  telephone?: string;
};

type BackendRdv = {
  id: string;
  patient_id?: string;
  patient_nom: string;
  patient_telephone?: string;
  patient_email?: string;
  date_heure: string;
  motif: string;
  statut: "EN_ATTENTE" | "CONFIRME" | "ANNULE";
};

function getWeekDays(baseDate: Date) {
  const monday = new Date(baseDate);
  monday.setDate(baseDate.getDate() - ((baseDate.getDay() + 6) % 7));
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      name: d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""),
      num: d.getDate().toString(),
      fullDate: new Date(d),
      active: d.toDateString() === new Date().toDateString(),
    };
  });
}

function backendStatusToUi(status: BackendRdv["statut"]): Status {
  if (status === "CONFIRME") return "confirmed";
  if (status === "ANNULE") return "canceled";
  return "pending";
}

function uiStatusToBackend(status: Status): BackendRdv["statut"] {
  if (status === "confirmed") return "CONFIRME";
  if (status === "canceled") return "ANNULE";
  return "EN_ATTENTE";
}

// ─── Timezone-aware date helpers ──────────────────────────────────────────────
function toLocalDate(dateStr: string): Date {
  return new Date(new Date(dateStr).toLocaleString("en-US", { timeZone: USER_TIMEZONE }));
}

function getDayIndexFromDate(dateStr: string, weekDays: ReturnType<typeof getWeekDays>) {
  const localDate = toLocalDate(dateStr);
  return weekDays.findIndex((w) => {
    const wd = w.fullDate;
    return (
      wd.getFullYear() === localDate.getFullYear() &&
      wd.getMonth() === localDate.getMonth() &&
      wd.getDate() === localDate.getDate()
    );
  });
}

function mapBackendRdvToEvent(
  rdv: BackendRdv,
  weekDays: ReturnType<typeof getWeekDays>
): RdvEvent | null {
  const localDate = toLocalDate(rdv.date_heure);
  const dayIndex = getDayIndexFromDate(rdv.date_heure, weekDays);

  if (dayIndex === -1) return null;

  return {
    id: rdv.id,
    dayIndex,
    start: localDate.getHours() + localDate.getMinutes() / 60,
    duration: 1,
    title: rdv.patient_nom ?? "Patient",
    subtitle: rdv.motif ?? "",
    status: backendStatusToUi(rdv.statut),
  };
}

const STATUS_CARD: Record<Status, string> = {
  confirmed: "bg-green-50 border-l-4 border-green-400",
  pending: "bg-orange-50 border-l-4 border-orange-400",
  canceled: "bg-red-50 border-l-4 border-red-400 opacity-70",
};

const STATUS_TEXT: Record<Status, string> = {
  confirmed: "text-green-700",
  pending: "text-orange-600",
  canceled: "text-red-500",
};

const STATUS_BADGE: Record<Status, React.ReactNode> = {
  confirmed: (
    <>
      <CheckCircle2 size={10} /> Confirmé
    </>
  ),
  pending: (
    <>
      <Clock size={10} /> En attente
    </>
  ),
  canceled: (
    <>
      <XCircle size={10} /> Annulé
    </>
  ),
};

// ─── Toast ────────────────────────────────────────────────────────────────────
type ToastData = { type: "success" | "error"; message: string } | null;

function Toast({ toast }: { toast: ToastData }) {
  if (!toast) return null;

  return (
    <div
      className={`fixed top-6 right-6 z-[100] flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border ${toast.type === "success"
        ? "bg-green-50 border-green-200 text-green-800"
        : "bg-red-50 border-red-200 text-red-800"
        }`}
    >
      {toast.type === "success" ? (
        <CheckCircle size={18} className="text-green-500 flex-shrink-0" />
      ) : (
        <XCircle size={18} className="text-red-500 flex-shrink-0" />
      )}
      <p className="text-sm font-medium">{toast.message}</p>
    </div>
  );
}

// ─── Delete Confirm Modal ─────────────────────────────────────────────────────
function DeleteModal({
  title,
  onConfirm,
  onClose,
}: {
  title: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[380px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-navin-dark text-base">Supprimer le rendez-vous</h3>
          <button onClick={onClose}>
            <X size={18} className="text-slate-400 hover:text-slate-600" />
          </button>
        </div>
        <p className="text-sm text-slate-500 mb-6">
          Êtes-vous sûr de vouloir supprimer le RDV de{" "}
          <span className="font-semibold text-slate-700">{title}</span> ? Cette action est irréversible.
        </p>
        <div className="flex items-center gap-3">
          <button
            onClick={onConfirm}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors"
          >
            <Trash2 size={14} /> Supprimer
          </button>
          <button onClick={onClose} className="btn-navin-outline text-sm">
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Event Detail Modal ───────────────────────────────────────────────────────
function EventModal({
  evt,
  weekDays,
  onClose,
  onDelete,
  onStatusChange,
}: {
  evt: RdvEvent;
  weekDays: ReturnType<typeof getWeekDays>;
  onClose: () => void;
  onDelete: () => void;
  onStatusChange: (s: Status) => void;
}) {
  const [showDelete, setShowDelete] = useState(false);
  const h = Math.floor(evt.start);
  const m = (evt.start - h) * 60;
  const timeStr = `${h.toString().padStart(2, "0")}:${m === 0 ? "00" : "30"}`;
  const day = weekDays[evt.dayIndex];

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[400px] p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-bold text-navin-dark text-base">Détail du rendez-vous</h3>
            <button onClick={onClose}>
              <X size={18} className="text-slate-400 hover:text-slate-600" />
            </button>
          </div>

          <div className="space-y-0 mb-5 rounded-xl border border-slate-100 overflow-hidden">
            {[
              { label: "Patient", value: evt.title },
              { label: "Motif", value: evt.subtitle },
              { label: "Jour", value: `${day?.name} ${day?.num}` },
              { label: "Heure", value: timeStr },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between px-4 py-3 border-b border-slate-100 last:border-0"
              >
                <span className="text-sm text-slate-400">{row.label}</span>
                <span className="text-sm font-semibold text-slate-700">{row.value}</span>
              </div>
            ))}

            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-slate-400">Statut</span>
              <select
                value={evt.status}
                onChange={(e) => onStatusChange(e.target.value as Status)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer focus:outline-none ${evt.status === "confirmed"
                  ? "bg-green-50 text-green-700 border-green-200"
                  : evt.status === "pending"
                    ? "bg-orange-50 text-orange-700 border-orange-200"
                    : "bg-red-50 text-red-600 border-red-200"
                  }`}
              >
                <option value="confirmed">Confirmé</option>
                <option value="pending">En attente</option>
                <option value="canceled">Annulé</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowDelete(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 text-sm font-semibold transition-colors"
            >
              <Trash2 size={14} /> Supprimer
            </button>
            <button onClick={onClose} className="btn-navin-outline text-sm ml-auto">
              Fermer
            </button>
          </div>
        </div>
      </div>

      {showDelete && (
        <DeleteModal
          title={evt.title}
          onClose={() => setShowDelete(false)}
          onConfirm={() => {
            onDelete();
            setShowDelete(false);
            onClose();
          }}
        />
      )}
    </>
  );
}

// ─── New RDV Modal ────────────────────────────────────────────────────────────
function NewRdvModal({
  prefillDay,
  prefillTime,
  prefillPatientId,
  weekDays,
  patients,
  assistantId,
  doctorId,
  onClose,
  onCreated,
  showToast,
}: {
  prefillDay: string;
  prefillTime: string;
  prefillPatientId?: string;
  weekDays: ReturnType<typeof getWeekDays>;
  patients: PatientItem[];
  assistantId: string;
  doctorId: string;
  onClose: () => void;
  onCreated: () => Promise<void>;
  showToast: (type: "success" | "error", msg: string) => void;
}) {
  const [patientId, setPatientId] = useState(prefillPatientId || "");
  const [motif, setMotif] = useState("");
  const [day, setDay] = useState(prefillDay);
  const [time, setTime] = useState(prefillTime);
  const [duration, setDuration] = useState("1.0");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!patientId) e.patient = "Le patient est requis.";
    if (!motif.trim()) e.motif = "Le motif est requis.";
    if (!time) {
      e.time = "L'heure est requise.";
    } else {
      const [h] = time.split(":").map(Number);
      if (h < START_HOUR || h >= 18) {
        e.time = "L'heure doit être entre 08:00 et 18:00.";
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      showToast("error", "Veuillez corriger les erreurs avant d'enregistrer.");
      return;
    }
    try {
      setSaving(true);
      const selectedPatient = patients.find((p) => p.id === patientId);
      if (!selectedPatient) {
        showToast("error", "Patient introuvable.");
        return;
      }
      const selectedDay = weekDays[parseInt(day)];
      const [h, m] = time.split(":").map(Number);
      const dateHeure = new Date(selectedDay.fullDate);
      dateHeure.setHours(h, m, 0, 0);
      await rendezVousService.create({
        patient_id: selectedPatient.id,
        docteur_id: doctorId,
        assistant_id: assistantId,
        patient_nom: `${selectedPatient.prenom} ${selectedPatient.nom}`,
        patient_telephone: selectedPatient.numero_telephone || selectedPatient.telephone || "",
        patient_email: selectedPatient.email || "",
        date_heure: dateHeure.toISOString(),
        motif: motif.trim(),
        statut: "EN_ATTENTE",
      });
      await onCreated();
      showToast("success", `RDV pour ${selectedPatient.prenom} ${selectedPatient.nom} ajouté avec succès !`);
      onClose();
    } catch (error) {
      console.error(error);
      showToast("error", "Erreur lors de la création du rendez-vous.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[440px] p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-navin-dark text-base">Planifier un rendez-vous</h3>
          <button onClick={onClose}>
            <X size={18} className="text-slate-400 hover:text-slate-600" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-navin">Patient</label>
            <select
              className={`select-navin ${errors.patient ? "border-red-400" : ""}`}
              value={patientId}
              onChange={(e) => { setPatientId(e.target.value); setErrors((p) => ({ ...p, patient: "" })); }}
            >
              <option value="">Sélectionner un patient</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.prenom} {p.nom}</option>
              ))}
            </select>
            {errors.patient && <p className="text-xs text-red-500 mt-1">{errors.patient}</p>}
          </div>
          <div>
            <label className="label-navin">Motif</label>
            <div className="relative">
              <Stethoscope size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Ex: Consultation générale"
                value={motif}
                onChange={(e) => { setMotif(e.target.value); setErrors((p) => ({ ...p, motif: "" })); }}
                className={`input-navin pl-9 ${errors.motif ? "border-red-400" : ""}`}
              />
            </div>
            {errors.motif && <p className="text-xs text-red-500 mt-1">{errors.motif}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-navin">Jour</label>
              <select className="select-navin" value={day} onChange={(e) => setDay(e.target.value)}>
                {weekDays.map((d, i) => (
                  <option key={i} value={i}>{d.name} {d.num}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-navin">Heure</label>
              <input
                type="time"
                value={time}
                onChange={(e) => { setTime(e.target.value); setErrors((p) => ({ ...p, time: "" })); }}
                className={`input-navin ${errors.time ? "border-red-400" : ""}`}
              />
              {errors.time && <p className="text-xs text-red-500 mt-1">{errors.time}</p>}
            </div>
          </div>
          <div>
            <label className="label-navin">Durée prévue</label>
            <select className="select-navin" value={duration} onChange={(e) => setDuration(e.target.value)}>
              <option value="0.5">30 minutes</option>
              <option value="0.75">45 minutes</option>
              <option value="1.0">1 heure</option>
              <option value="1.5">1 heure 30</option>
              <option value="2.0">2 heures</option>
            </select>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn-navin flex items-center gap-2">
              <Plus size={15} /> {saving ? "Enregistrement..." : "Enregistrer"}
            </button>
            <button type="button" onClick={onClose} className="btn-navin-outline">Annuler</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Filter Panel ─────────────────────────────────────────────────────────────
function FilterPanel({
  active,
  onApply,
  onClose,
}: {
  active: Status | "all";
  onApply: (s: Status | "all") => void;
  onClose: () => void;
}) {
  const [pending, setPending] = useState<Status | "all">(active);
  const opts = [
    { label: "Tous les RDV", value: "all" as const, base: "bg-slate-50 text-slate-600 border-slate-200", sel: "bg-navin-primary text-white border-navin-primary" },
    { label: "Confirmé", value: "confirmed" as Status, base: "bg-green-50 text-green-700 border-green-200", sel: "bg-green-500 text-white border-green-500" },
    { label: "En attente", value: "pending" as Status, base: "bg-orange-50 text-orange-700 border-orange-200", sel: "bg-orange-400 text-white border-orange-400" },
    { label: "Annulé", value: "canceled" as Status, base: "bg-red-50 text-red-600 border-red-200", sel: "bg-red-500 text-white border-red-500" },
  ];
  return (
    <div className="absolute top-12 right-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-5 w-56">
      <div className="flex items-center justify-between mb-4">
        <p className="font-bold text-navin-dark text-sm">Filtrer par statut</p>
        <button onClick={onClose}><X size={15} className="text-slate-400" /></button>
      </div>
      <div className="space-y-2 mb-4">
        {opts.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setPending(opt.value)}
            className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${pending === opt.value ? opt.sel : opt.base}`}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <button onClick={() => { onApply(pending); onClose(); }} className="btn-navin w-full justify-center text-sm py-2.5">
        Confirmer
      </button>
    </div>
  );
}

// ─── Main Inner Component ─────────────────────────────────────────────────────
function AssistanteAgendaPageInner() {
  const [events, setEvents] = useState<RdvEvent[]>([]);
  const [patients, setPatients] = useState<PatientItem[]>([]);
  const [assistantId, setAssistantId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [doctorProfil, setDoctorProfil] = useState<{ nom: string; prenom: string; specialite?: string } | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [prefillDay, setPrefillDay] = useState("1");
  const [prefillTime, setPrefillTime] = useState("09:00");
  const [selectedEvt, setSelectedEvt] = useState<RdvEvent | null>(null);
  const [toast, setToast] = useState<ToastData>(null);
  const [filterStatus, setFilterStatus] = useState<Status | "all">("all");
  const [showFilter, setShowFilter] = useState(false);
  const [weekBase, setWeekBase] = useState(new Date());

  const weekDays = getWeekDays(weekBase);
  const searchParams = useSearchParams();

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const loadRendezVous = async (docteurId: string) => {
    try {
      const rdvRes = await rendezVousService.getByDoctor(docteurId);
      const backendItems = Array.isArray(rdvRes?.items) ? rdvRes.items : [];
      const mapped = backendItems
        .map((rdv: BackendRdv) => mapBackendRdvToEvent(rdv, weekDays))
        .filter(Boolean) as RdvEvent[];
      setEvents(mapped);
    } catch (error) {
      console.error("Erreur chargement agenda :", error);
      showToast("error", "Erreur lors du chargement des rendez-vous.");
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const user = JSON.parse(localStorage.getItem("user") || "{}");
        if (!user?.user_id) return;
        setAssistantId(user.user_id);
        const profil = await assistantService.getProfil(user.user_id);
        if (!profil?.doctor_related_id) return;
        setDoctorId(profil.doctor_related_id);
        try {
          const dp = await docteurService.getProfil(profil.doctor_related_id);
          setDoctorProfil(dp);
        } catch {
          setDoctorProfil(null);
        }
        const patientsRes = await patientService.getPatientsByDoctor(profil.doctor_related_id);
        setPatients(Array.isArray(patientsRes) ? patientsRes : []);
        const prefilledPatientId = searchParams.get("patient_id");
        if (prefilledPatientId) {
          setPrefillDay("1");
          setPrefillTime("09:00");
          setShowModal(true);
        }
        await loadRendezVous(profil.doctor_related_id);
      } catch (error) {
        console.error("Erreur chargement agenda :", error);
        showToast("error", "Erreur lors du chargement des données.");
      }
    };
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekBase]);

  const prevWeek = () => { const d = new Date(weekBase); d.setDate(d.getDate() - 7); setWeekBase(d); };
  const nextWeek = () => { const d = new Date(weekBase); d.setDate(d.getDate() + 7); setWeekBase(d); };

  const weekLabel = `${weekDays[0].num} – ${weekDays[5].num} ${weekDays[0].fullDate.toLocaleDateString("fr-FR", { month: "short", year: "numeric" })}`;

  const visibleEvents = useMemo(
    () => (filterStatus === "all" ? events : events.filter((e) => e.status === filterStatus)),
    [events, filterStatus]
  );

  const getEventStyle = (start: number, duration: number) => ({
    top: `${(start - START_HOUR) * HOUR_HEIGHT}px`,
    height: `${duration * HOUR_HEIGHT - 4}px`,
  });

  const handleGridClick = (e: React.MouseEvent<HTMLDivElement>, dayIndex: number) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const clickedHour = START_HOUR + y / HOUR_HEIGHT;
    const rounded = Math.floor(clickedHour * 2) / 2;
    const h = Math.floor(rounded);
    const m = (rounded - h) * 60;
    setPrefillDay(dayIndex.toString());
    setPrefillTime(`${h.toString().padStart(2, "0")}:${m === 0 ? "00" : "30"}`);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await rendezVousService.delete(id);
      setEvents((prev) => prev.filter((e) => e.id !== id));
      showToast("success", "RDV supprimé.");
    } catch (error) {
      console.error(error);
      showToast("error", "Erreur lors de la suppression.");
    }
  };

  const handleStatusChange = async (id: string, status: Status) => {
    try {
      await rendezVousService.updateStatut(id, uiStatusToBackend(status));
      setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
      setSelectedEvt((prev) => (prev?.id === id ? { ...prev, status } : prev));
      showToast("success", "Statut mis à jour avec succès.");
    } catch (error) {
      console.error(error);
      showToast("error", "Erreur lors de la mise à jour du statut.");
    }
  };

  const stats = {
    confirmed: events.filter((e) => e.status === "confirmed").length,
    pending: events.filter((e) => e.status === "pending").length,
    canceled: events.filter((e) => e.status === "canceled").length,
  };

  return (
    <AssistantGuard>
      <div className="flex min-h-screen bg-slate-50">
        <SidebarAssistante />
        <Toast toast={toast} />
        <main className="ml-60 flex-1 flex flex-col h-screen overflow-hidden">
          <div className="flex items-center justify-between px-8 py-5 border-b border-slate-100 bg-white flex-shrink-0">
            <div>
              <h1 className="text-2xl font-bold text-navin-dark">Agenda</h1>
              <p className="text-slate-400 text-sm mt-0.5">Planifiez et gérez les rendez-vous</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-slate-100 rounded-xl px-3 py-2">
                <button onClick={prevWeek} className="text-slate-500 hover:text-navin-primary transition-colors"><ChevronLeft size={16} /></button>
                <span className="text-sm font-semibold text-slate-700 w-36 text-center">{weekLabel}</span>
                <button onClick={nextWeek} className="text-slate-500 hover:text-navin-primary transition-colors"><ChevronRight size={16} /></button>
              </div>
              {doctorProfil && (
                <div className="flex items-center gap-2 bg-navin-light px-3 py-2 rounded-xl">
                  <div className="w-7 h-7 rounded-full bg-navin-primary flex items-center justify-center text-xs font-bold text-white">
                    {(doctorProfil.prenom?.[0] ?? "").toUpperCase()}{(doctorProfil.nom?.[0] ?? "").toUpperCase()}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-navin-dark leading-none">Dr. {doctorProfil.prenom} {doctorProfil.nom}</p>
                    {doctorProfil.specialite && <p className="text-xs text-slate-400">{doctorProfil.specialite}</p>}
                  </div>
                </div>
              )}
              <Link
                href="/assistant/rendez-vous/demandes"
                className="relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 transition-colors"
              >
                <BellRing size={15} />
                Demandes en attente
                {stats.pending > 0 && (
                  <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center">
                    {stats.pending}
                  </span>
                )}
              </Link>
              <div className="relative">
                <button
                  onClick={() => setShowFilter(!showFilter)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${filterStatus !== "all" || showFilter ? "bg-navin-primary text-white border-navin-primary" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}
                >
                  <Filter size={14} /> Filtrer
                  {filterStatus !== "all" && <span className="w-2 h-2 rounded-full bg-white" />}
                </button>
                {showFilter && <FilterPanel active={filterStatus} onApply={setFilterStatus} onClose={() => setShowFilter(false)} />}
              </div>
              <button onClick={() => { setPrefillDay("1"); setPrefillTime("09:00"); setShowModal(true); }} className="btn-navin flex items-center gap-2">
                <Plus size={16} /> Nouveau RDV
              </button>
              <NotificationPanel />
            </div>
          </div>

          <div className="flex items-center gap-6 px-8 py-3 border-b border-slate-100 bg-white flex-shrink-0">
            <div className="flex items-center gap-2 text-sm">
              <span className="w-2.5 h-2.5 rounded-full bg-green-400 flex-shrink-0" />
              <span className="text-slate-500">Confirmés</span>
              <span className="font-bold text-slate-700">{stats.confirmed}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-400 flex-shrink-0" />
              <span className="text-slate-500">En attente</span>
              <span className="font-bold text-slate-700">{stats.pending}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400 flex-shrink-0" />
              <span className="text-slate-500">Annulés</span>
              <span className="font-bold text-slate-700">{stats.canceled}</span>
            </div>
            {filterStatus !== "all" && (
              <button onClick={() => setFilterStatus("all")} className="flex items-center gap-1 text-xs text-navin-primary hover:underline ml-2">
                <X size={11} /> Réinitialiser le filtre
              </button>
            )}
            <p className="ml-auto text-xs text-slate-400">Cliquez sur une case vide pour ajouter un RDV</p>
          </div>

          <div className="flex-1 overflow-auto px-8 py-4">
            <div className="flex min-w-0">
              <div className="w-16 flex-shrink-0">
                <div className="h-10" />
                {HOURS.map((h) => (
                  <div key={h} className="flex items-start justify-end pr-3" style={{ height: `${HOUR_HEIGHT}px` }}>
                    <span className="text-xs text-slate-400 font-medium -mt-2">{h.toString().padStart(2, "0")}:00</span>
                  </div>
                ))}
              </div>
              <div className="flex-1 grid grid-cols-6 gap-0.5">
                {weekDays.map((day, i) => (
                  <div
                    key={i}
                    className={`h-10 flex flex-col items-center justify-center rounded-xl mb-1 transition-colors ${day.active ? "bg-navin-primary text-white" : "bg-white text-slate-500 hover:bg-navin-light"}`}
                  >
                    <span className="text-xs font-medium capitalize">{day.name}</span>
                    <span className={`text-sm font-bold ${day.active ? "text-white" : "text-slate-700"}`}>{day.num}</span>
                  </div>
                ))}
                {weekDays.map((_, dayIndex) => (
                  <div
                    key={dayIndex}
                    className="relative cursor-pointer bg-white/50 hover:bg-slate-50/80 transition-colors"
                    style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}
                    onClick={(e) => handleGridClick(e, dayIndex)}
                  >
                    {HOURS.map((h) => (
                      <div key={h} className="absolute left-0 right-0 border-t border-slate-100" style={{ top: `${(h - START_HOUR) * HOUR_HEIGHT}px` }} />
                    ))}
                    {HOURS.map((h) => (
                      <div key={`half-${h}`} className="absolute left-0 right-0 border-t border-slate-50" style={{ top: `${(h - START_HOUR) * HOUR_HEIGHT + HOUR_HEIGHT / 2}px` }} />
                    ))}
                    {visibleEvents.filter((e) => e.dayIndex === dayIndex).map((evt) => (
                      <div
                        key={evt.id}
                        onClick={(e) => { e.stopPropagation(); setSelectedEvt(evt); }}
                        className={`absolute left-1 right-1 rounded-xl px-2 py-1.5 cursor-pointer overflow-hidden group hover:shadow-md transition-shadow ${STATUS_CARD[evt.status]}`}
                        style={getEventStyle(evt.start, evt.duration)}
                      >
                        <p className={`text-xs font-bold truncate ${STATUS_TEXT[evt.status]}`}>{evt.title}</p>
                        <p className="text-xs text-slate-500 truncate">{evt.subtitle}</p>
                        <div className={`flex items-center gap-1 text-xs font-medium mt-1 ${STATUS_TEXT[evt.status]}`}>
                          {STATUS_BADGE[evt.status]}
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(evt.id); }}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 shadow-sm"
                        >
                          <Trash2 size={10} className="text-red-500" />
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>

        <MessagesPanel />

        {showModal && (
          <NewRdvModal
            prefillDay={prefillDay}
            prefillTime={prefillTime}
            prefillPatientId={searchParams.get("patient_id") || ""}
            weekDays={weekDays}
            patients={patients}
            assistantId={assistantId}
            doctorId={doctorId}
            onClose={() => setShowModal(false)}
            onCreated={async () => { if (!doctorId) return; await loadRendezVous(doctorId); }}
            showToast={showToast}
          />
        )}

        {selectedEvt && (
          <EventModal
            evt={selectedEvt}
            weekDays={weekDays}
            onClose={() => setSelectedEvt(null)}
            onDelete={() => handleDelete(selectedEvt.id)}
            onStatusChange={(s) => handleStatusChange(selectedEvt.id, s)}
          />
        )}
      </div>
    </AssistantGuard>
  );
}

// ─── Page Export ──────────────────────────────────────────────────────────────
export default function AssistanteAgendaPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen text-slate-400 text-sm">Chargement...</div>}>
      <AssistanteAgendaPageInner />
    </Suspense>
  );
}