"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import NotificationPanel from "@/components/ui/NotificationPanel";
import {
  Users, CalendarCheck, Clock, CheckCircle, AlertCircle,
  ChevronRight, ClipboardList, CheckSquare, Square,
  BellRing, Plus, X, User
} from "lucide-react";
import MessagesPanel from "@/components/ui/MessagesPanel";
import api from "@/lib/api";
import { authService } from "@/services/auth.service";

type StatutRDV = "CONFIRME" | "EN_ATTENTE" | "ANNULE";
type Priority = "urgent" | "normal";
type Task = { id: number; title: string; desc: string; done: boolean; priority: Priority };

const TASKS_KEY = "assistant_tasks";

const STATUT_STYLES: Record<StatutRDV, string> = {
  CONFIRME:   "bg-green-50 text-green-700 border border-green-200",
  EN_ATTENTE: "bg-orange-50 text-orange-700 border border-orange-200",
  ANNULE:     "bg-red-50 text-red-600 border border-red-200",
};
const STATUT_LABELS: Record<StatutRDV, string> = {
  CONFIRME: "Confirmé", EN_ATTENTE: "En attente", ANNULE: "Annulé",
};
const STATUT_ICONS: Record<StatutRDV, React.ReactNode> = {
  CONFIRME:   <CheckCircle size={12} className="text-green-600" />,
  EN_ATTENTE: <Clock size={12} className="text-orange-500" />,
  ANNULE:     <AlertCircle size={12} className="text-red-500" />,
};

const timeAgo = (dateStr: string): string => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `il y a ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `il y a ${hrs}h`;
  return `il y a ${Math.floor(hrs / 24)}j`;
};

const NOTIF_CONFIG: Record<string, { color: string; icon: React.ReactNode }> = {
  REPONSE_DEMANDE_ASSISTANT: { color: "bg-green-100 text-green-600",   icon: <CheckCircle size={12} /> },
  DEMANDE_ASSISTANT:         { color: "bg-orange-100 text-orange-600", icon: <Clock size={12} /> },
  MESSAGE:                   { color: "bg-blue-100 text-blue-600",     icon: <BellRing size={12} /> },
};

// ── Modal ajout tâche ──────────────────────────────────────────────────────────
function AddTaskModal({ onClose, onAdd }: { onClose: () => void; onAdd: (t: Task) => void }) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [errors, setErrors] = useState<{ title?: string }>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setErrors({ title: "Le titre est requis." }); return; }
    onAdd({ id: Date.now(), title: title.trim(), desc: desc.trim(), done: false, priority });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[420px] p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-navin-dark text-base">Ajouter une tâche</h3>
          <button onClick={onClose}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-navin">Titre</label>
            <input
              type="text"
              placeholder="Ex: Rappeler M. Dupont..."
              value={title}
              onChange={(e) => { setTitle(e.target.value); setErrors({}); }}
              className={`input-navin ${errors.title ? "border-red-400" : ""}`}
            />
            {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title}</p>}
          </div>
          <div>
            <label className="label-navin">
              Description <span className="text-slate-400 font-normal">(optionnel)</span>
            </label>
            <input
              type="text"
              placeholder="Ex: Résultats labo à communiquer..."
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="input-navin"
            />
          </div>
          <div>
            <label className="label-navin">Priorité</label>
            <div className="flex gap-2 mt-1">
              {(["normal", "urgent"] as Priority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    priority === p
                      ? p === "urgent"
                        ? "bg-red-50 border-red-400 text-red-600"
                        : "bg-navin-light border-navin-primary text-navin-primary"
                      : "border-slate-200 text-slate-400 hover:border-slate-300"
                  }`}
                >
                  {p === "urgent" ? "🔴 Urgent" : "🔵 Normal"}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <button type="submit" className="btn-navin flex items-center gap-2 text-sm">
              <Plus size={15} /> Ajouter
            </button>
            <button type="button" onClick={onClose} className="btn-navin-outline text-sm">Annuler</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Page principale ────────────────────────────────────────────────────────────
export default function AssistanteDashboard() {
  const router = useRouter();

  const [tasks, setTasks]               = useState<Task[]>([]);
  const [showAddTask, setShowAddTask]   = useState(false);
  const [rdvsAujourdhui, setRdvsAujourdhui] = useState<any[]>([]);
  const [totalPatients, setTotalPatients]   = useState(0);
  const [rdvsEnAttente, setRdvsEnAttente]   = useState(0);
  const [patientsRecents, setPatientsRecents] = useState<any[]>([]);
  const [notifications, setNotifications]   = useState<any[]>([]);
  const [loading, setLoading]           = useState(true);
  const [errorMsg, setErrorMsg]         = useState<string | null>(null);

  const today = new Date().toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  // ── localStorage tâches ──────────────────────────────────────────────────────
  useEffect(() => {
    try {
      const saved = localStorage.getItem(TASKS_KEY);
      if (saved) setTasks(JSON.parse(saved));
    } catch { setTasks([]); }
  }, []);

  useEffect(() => {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  }, [tasks]);

  const addTask    = (t: Task)  => setTasks(prev => [t, ...prev]);
  const toggleTask = (id: number) => setTasks(prev => prev.map(x => x.id === id ? { ...x, done: !x.done } : x));
  const deleteTask = (id: number) => setTasks(prev => prev.filter(x => x.id !== id));

  // ── Fetch données dashboard ──────────────────────────────────────────────────
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const user = authService.getCurrentUser();
        if (!user) {
          setErrorMsg("Session expirée, veuillez vous reconnecter.");
          setLoading(false);
          return;
        }

        const assistantId = user.user_id;

        // Profil → doctor_related_id
        const profilRes = await api.get(`/assistants/${assistantId}/profil`);
        const docteurId: string | null = profilRes.data?.doctor_related_id ?? null;

        if (!docteurId) {
          setErrorMsg("Votre compte n'est pas encore lié à un médecin.");
          setLoading(false);
          return;
        }

        // RDV
        const rdvRes  = await api.get(`/rendez-vous/docteur/${docteurId}`);
        const allRdvs: any[] = rdvRes.data?.items ?? rdvRes.data ?? [];
        const todayStr = new Date().toISOString().split("T")[0];
        const todayRdvs = allRdvs.filter((rdv: any) => rdv.date_heure?.startsWith(todayStr));
        setRdvsAujourdhui(todayRdvs);
        setRdvsEnAttente(allRdvs.filter((rdv: any) => rdv.statut === "EN_ATTENTE").length);

        // Patients
        const patientsRes = await api.get(`/patients/medecin/${docteurId}`);
        const patients: any[] = patientsRes.data?.items ?? patientsRes.data ?? [];
        setTotalPatients(patients.length);
        setPatientsRecents(
          patients.slice(-3).reverse().map((p: any) => ({
            id: p.id,
            name: `${p.prenom ?? ""} ${p.nom ?? ""}`.trim(),
            lastVisit: p.updated_at
              ? new Date(p.updated_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })
              : "—",
            initials: `${p.prenom?.[0] ?? ""}${p.nom?.[0] ?? ""}`.toUpperCase(),
          }))
        );

        // Notifications
        try {
          const notifRes = await api.get(`/notifications/${assistantId}`);
          const notifs   = notifRes.data?.notifications || notifRes.data || [];
          setNotifications(notifs.slice(0, 5));
        } catch {
          setNotifications([]);
        }

      } catch (error: any) {
        console.error("Erreur dashboard assistant:", error);
        setErrorMsg("Erreur lors du chargement des données.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const stats = [
    { label: "Patients enregistrés",      value: totalPatients,        icon: Users,         color: "text-navin-primary", bg: "bg-navin-light", border: "border-l-navin-primary" },
    { label: "RDV aujourd'hui",           value: rdvsAujourdhui.length, icon: CalendarCheck, color: "text-green-600",     bg: "bg-green-50",   border: "border-l-green-500" },
    { label: "En attente de confirmation", value: rdvsEnAttente,        icon: Clock,         color: "text-orange-500",    bg: "bg-orange-50",  border: "border-l-orange-400" },
  ];

  const urgentCount = tasks.filter(t => !t.done && t.priority === "urgent").length;

  return (
      <div className="flex min-h-screen bg-slate-50">
        <SidebarAssistante />
        <main className="ml-60 flex-1 p-8">

          {/* ── Header ── */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-navin-dark">Tableau de bord</h1>
              <p className="text-slate-400 text-sm mt-0.5 capitalize">{today}</p>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={() => router.push("/assistant/patients/ajouter")}
                className="btn-navin-outline flex items-center gap-2 text-sm">
                <User size={15} /> Nouveau patient
              </button>
              <button onClick={() => router.push("/assistant/rendez-vous")}
                className="btn-navin flex items-center gap-2 text-sm">
                <Plus size={15} /> Prendre RDV
              </button>
              <NotificationPanel />
            </div>
          </div>

          {/* ── Erreur ── */}
          {errorMsg && (
            <div className="mb-6 bg-orange-50 border border-orange-200 text-orange-700 text-sm px-4 py-3 rounded-xl flex items-center gap-2">
              <AlertCircle size={16} /> {errorMsg}
            </div>
          )}

          {/* ── Stats ── */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            {stats.map((s) => (
              <div key={s.label} className={`card-navin flex items-center gap-4 border-l-4 ${s.border}`}>
                <div className={`w-11 h-11 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
                  <s.icon size={20} className={s.color} />
                </div>
                <div>
                  <p className="text-xs text-slate-400">{s.label}</p>
                  {loading
                    ? <div className="h-7 w-10 bg-slate-200 animate-pulse rounded mt-1" />
                    : <p className="text-2xl font-bold text-slate-800">{s.value}</p>}
                </div>
              </div>
            ))}
          </div>

          {/* ── Grid ── */}
          <div className="grid grid-cols-[1fr_360px] gap-6">
            <div className="space-y-6">

              {/* Agenda */}
              <div className="card-navin p-0 overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                  <h2 className="font-bold text-navin-dark text-sm">Agenda d'aujourd'hui</h2>
                  <Link href="/assistant/rendez-vous"
                    className="text-xs text-navin-primary hover:underline flex items-center gap-1">
                    Voir l'agenda complet <ChevronRight size={12} />
                  </Link>
                </div>
                <div className="divide-y divide-slate-100">
                  {loading ? (
                    <div className="px-6 py-4 text-sm text-slate-400 animate-pulse">Chargement...</div>
                  ) : rdvsAujourdhui.length === 0 ? (
                    <div className="px-6 py-4 text-sm text-slate-400">Aucun rendez-vous aujourd'hui.</div>
                  ) : (
                    rdvsAujourdhui.map((rdv: any, i: number) => {
                      const statut = rdv.statut as StatutRDV;
                      const heure  = new Date(rdv.date_heure).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
                      return (
                        <div key={i} className="flex items-center justify-between px-6 py-3 hover:bg-slate-50 transition-colors">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                              <span className="text-xs font-bold text-navin-primary">
                                {rdv.patient_nom?.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-slate-700">{rdv.patient_nom}</p>
                              <p className="text-xs text-slate-400">{rdv.motif}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">{heure}</span>
                            <span className={`text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1 ${STATUT_STYLES[statut] ?? ""}`}>
                              {STATUT_ICONS[statut]} {STATUT_LABELS[statut] ?? statut}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Patients récents */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-bold text-navin-dark text-sm">Patients récents</h2>
                  <Link href="/assistant/patients"
                    className="text-xs text-navin-primary hover:underline flex items-center gap-1">
                    Voir tout <ChevronRight size={12} />
                  </Link>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  {loading ? (
                    [1, 2, 3].map(i => (
                      <div key={i} className="card-navin flex flex-col items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-slate-200 animate-pulse" />
                        <div className="h-4 w-24 bg-slate-200 animate-pulse rounded" />
                      </div>
                    ))
                  ) : patientsRecents.length === 0 ? (
                    <p className="text-sm text-slate-400 col-span-3">Aucun patient récent.</p>
                  ) : (
                    patientsRecents.map((p) => (
                      <div key={p.id} className="card-navin flex flex-col items-center text-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-navin-light flex items-center justify-center">
                          <span className="text-sm font-bold text-navin-primary">{p.initials}</span>
                        </div>
                        <div>
                          <p className="font-bold text-slate-700 text-sm">{p.name}</p>
                          <p className="text-xs text-slate-400 mt-0.5">Dernière visite : {p.lastVisit}</p>
                        </div>
                        <Link href={`/assistant/patients/${p.id}`}
                          className="btn-navin-outline text-xs py-1.5 px-4 w-full text-center">
                          Voir le dossier
                        </Link>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* ── Colonne droite ── */}
            <div className="space-y-6">

              {/* Tâches avec localStorage */}
              <div className="card-navin">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-bold text-navin-dark text-sm flex items-center gap-2">
                    <ClipboardList size={16} className="text-navin-primary" /> Mes tâches
                    {urgentCount > 0 && (
                      <span className="ml-1 bg-red-100 text-red-600 text-xs font-bold px-2 py-0.5 rounded-full">
                        {urgentCount} urgent{urgentCount > 1 ? "s" : ""}
                      </span>
                    )}
                  </h2>
                  <button
                    onClick={() => setShowAddTask(true)}
                    className="w-7 h-7 rounded-lg bg-navin-light flex items-center justify-center hover:bg-navin-primary hover:text-white text-navin-primary transition-colors"
                  >
                    <Plus size={15} />
                  </button>
                </div>

                <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                  {[...tasks]
                    .sort((a, b) => {
                      if (a.done !== b.done) return a.done ? 1 : -1;
                      if (a.priority !== b.priority) return a.priority === "urgent" ? -1 : 1;
                      return 0;
                    })
                    .map((t) => (
                      <div key={t.id}
                        className="w-full flex items-start gap-3 hover:bg-slate-50 rounded-xl px-2 py-2.5 transition-colors group">
                        <button onClick={() => toggleTask(t.id)} className="flex-shrink-0 mt-0.5">
                          {t.done
                            ? <CheckSquare size={18} className="text-navin-primary" />
                            : <Square size={18} className="text-slate-300" />}
                        </button>
                        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => toggleTask(t.id)}>
                          <div className="flex items-center gap-1.5">
                            {t.priority === "urgent" && !t.done && (
                              <span className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0" />
                            )}
                            <p className={`text-sm font-semibold truncate ${t.done ? "line-through text-slate-400" : "text-slate-700"}`}>
                              {t.title}
                            </p>
                          </div>
                          {t.desc && <p className="text-xs text-slate-400 mt-0.5 truncate">{t.desc}</p>}
                        </div>
                        <button
                          onClick={() => deleteTask(t.id)}
                          className="flex-shrink-0 w-6 h-6 rounded-lg flex items-center justify-center text-slate-300 hover:bg-red-50 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 mt-0.5"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  {tasks.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-4">Aucune tâche pour l'instant.</p>
                  )}
                </div>

                {tasks.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <p className="text-xs text-slate-400">
                      {tasks.filter(t => t.done).length}/{tasks.length} terminées
                    </p>
                    <div className="flex-1 mx-3 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-navin-primary rounded-full transition-all"
                        style={{ width: `${(tasks.filter(t => t.done).length / tasks.length) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Activité récente — notifications réelles */}
              <div className="card-navin">
                <h2 className="font-bold text-navin-dark text-sm mb-4 flex items-center gap-2">
                  <BellRing size={16} className="text-navin-primary" /> Activité récente
                </h2>
                <div className="relative">
                  <div className="absolute left-3.5 top-0 bottom-0 w-px bg-slate-100" />
                  <div className="space-y-4">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-2">Aucune activité récente.</p>
                    ) : (
                      notifications.map((n: any, i: number) => {
                        const style = NOTIF_CONFIG[n.type] ?? {
                          color: "bg-purple-100 text-purple-600",
                          icon: <BellRing size={12} />,
                        };
                        return (
                          <div key={i} className="flex items-start gap-3 relative">
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 z-10 ${style.color}`}>
                              {style.icon}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-slate-700 leading-snug line-clamp-2">
                                {n.message}
                              </p>
                              <p className="text-xs text-slate-400 mt-0.5">
                                {n.date_envoi ? timeAgo(n.date_envoi) : "—"}
                              </p>
                            </div>
                            {!n.lu && (
                              <span className="flex-shrink-0 w-2 h-2 rounded-full bg-navin-primary mt-1.5" />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
                <Link
                  href="/assistant/notifications"
                  className="mt-4 text-xs text-navin-primary hover:underline flex items-center gap-1 pt-3 border-t border-slate-100"
                >
                  Voir toutes les notifications <ChevronRight size={12} />
                </Link>
              </div>

            </div>
          </div>
        </main>

        {showAddTask && (
          <AddTaskModal
            onClose={() => setShowAddTask(false)}
            onAdd={addTask}
          />
        )}
        <MessagesPanel />
      </div>
  );
}