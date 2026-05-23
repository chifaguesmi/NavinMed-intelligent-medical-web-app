"use client";

import { useState, useRef, useEffect } from "react";
import {
  Bell, X, CheckCheck, Calendar, Clock,
  UserCheck, XCircle, Info, Loader2, Stethoscope,
} from "lucide-react";
import notificationService, { Notification } from "@/services/notificationService";
import { authService } from "@/services/auth.service";

// ── 4 types de notifications ──────────────────────────────────────────────────
const getIconConfig = (type: string) => {
  switch (type) {
    case "ASSISTANTE_CONNECTEE":
      return { icon: UserCheck, color: "bg-emerald-50 text-emerald-600" };
    case "NOUVELLE_DEMANDE_RDV":
      return { icon: Calendar, color: "bg-blue-50 text-blue-600" };
    case "RAPPEL_RDV_NON_CONFIRME":
      return { icon: Clock, color: "bg-amber-50 text-amber-600" };
    case "RDV_ANNULE_PATIENT":
      return { icon: XCircle, color: "bg-red-50 text-red-600" };
    // Rétrocompatibilité anciens types
    case "DEMANDE_ASSISTANT":
      return { icon: UserCheck, color: "bg-purple-50 text-purple-600" };
    case "REPONSE_DEMANDE_ASSISTANT":
      return { icon: UserCheck, color: "bg-green-50 text-green-600" };
    default:
      return { icon: Info, color: "bg-slate-100 text-slate-500" };
  }
};

// ── Rendu du message selon le type ────────────────────────────────────────────
function NotifMessage({ notif }: { notif: Notification }) {
  switch (notif.type) {
    case "ASSISTANTE_CONNECTEE":
      return (
        <p className="text-sm leading-snug">
          <span className="font-bold text-emerald-700">Assistante connectée 👋</span>
          <br />
          <span className="text-slate-500 font-normal">{notif.message}</span>
        </p>
      );
    case "NOUVELLE_DEMANDE_RDV":
      return (
        <p className="text-sm leading-snug">
          <span className="font-bold text-blue-700">Nouvelle demande de RDV</span>
          <br />
          <span className="text-slate-500 font-normal">{notif.message}</span>
        </p>
      );
    case "RAPPEL_RDV_NON_CONFIRME":
      return (
        <p className="text-sm leading-snug">
          <span className="font-bold text-amber-700">⚠ Rappel — Action requise</span>
          <br />
          <span className="text-slate-500 font-normal">{notif.message}</span>
        </p>
      );
    case "RDV_ANNULE_PATIENT": {
      const motifMatch = notif.message.match(/Motif\s*:\s*(.+)/i);
      const motif = motifMatch ? motifMatch[1] : null;
      const base = motif ? notif.message.replace(/Motif\s*:.+/i, "").trim() : notif.message;
      return (
        <p className="text-sm leading-snug">
          <span className="font-bold text-red-700">Rendez-vous annulé</span>
          <br />
          <span className="text-slate-600 font-normal">{base}</span>
          {motif && (
            <>
              <br />
              <span className="text-slate-400 italic font-normal">Motif : {motif}</span>
            </>
          )}
        </p>
      );
    }
    default:
      return (
        <p className={`text-sm ${!notif.lu ? "font-bold text-navin-dark" : "font-medium text-slate-600"}`}>
          {notif.message}
        </p>
      );
  }
}

// ── Formatage date ─────────────────────────────────────────────────────────────
const formatDate = (dateStr: string) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "À l'instant";
  if (mins < 60) return `il y a ${mins} min`;
  if (hours < 24) return `il y a ${hours}h`;
  if (days < 7) return `il y a ${days}j`;
  return d.toLocaleDateString("fr-FR");
};

// ── Composant ──────────────────────────────────────────────────────────────────
export default function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [userId, setUserId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.lu).length;

  // ── Chargement ───────────────────────────────────────────────────────────────
  const load = async (uid: string) => {
    setLoading(true);
    try {
      const data = await notificationService.getAll(uid);
      const sorted = [...(data.notifications ?? [])].sort(
        (a, b) =>
          new Date(b.date_envoi ?? "").getTime() -
          new Date(a.date_envoi ?? "").getTime()
      );
      setNotifications(sorted);
    } catch (err) {
      console.error("NotificationPanel:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const user = authService.getCurrentUser();
    if (!user) return;
    setUserId(user.user_id);
    load(user.user_id);
  }, []);

  // Rafraîchir à chaque ouverture
  useEffect(() => {
    if (open && userId) load(userId);
  }, [open]);

  // Polling 60s
  useEffect(() => {
    if (!userId) return;
    const t = setInterval(() => load(userId), 60000);
    return () => clearInterval(t);
  }, [userId]);

  // ── Clic extérieur ───────────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ── Actions ──────────────────────────────────────────────────────────────────
  const markAsRead = async (id: string) => {
    try {
      await notificationService.markAsRead(userId, id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, lu: true } : n))
      );
    } catch (err) { console.error(err); }
  };

  const markAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead(userId);
      setNotifications((prev) => prev.map((n) => ({ ...n, lu: true })));
    } catch (err) { console.error(err); }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="relative" ref={panelRef}>

      {/* Bouton Bell */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-all shadow-sm border
          ${open
            ? "bg-navin-primary border-navin-primary"
            : "bg-white border-slate-200 hover:bg-slate-50"
          }`}
      >
        <Bell size={17} className={open ? "text-white" : "text-navin-dark"} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 bg-red-500 rounded-full flex items-center justify-center border-2 border-white px-0.5">
            <span className="text-white text-[9px] font-bold">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-12 w-[360px] bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden flex flex-col"
          style={{ maxHeight: "calc(100vh - 100px)" }}>

          {/* Header */}
          <div className="bg-gradient-to-r from-navin-dark to-navin-primary px-5 py-4 flex items-center justify-between shrink-0">
            <div>
              <h3 className="font-bold text-white text-sm">Notifications</h3>
              <p className="text-white/60 text-xs mt-0.5">
                {unreadCount > 0
                  ? `${unreadCount} non lue${unreadCount > 1 ? "s" : ""}`
                  : "Tout est à jour ✓"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="flex items-center gap-1 text-white/70 hover:text-white text-xs transition-colors px-2 py-1 rounded-lg hover:bg-white/10"
                >
                  <CheckCheck size={12} /> Tout lire
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors"
              >
                <X size={14} className="text-white" />
              </button>
            </div>
          </div>

          {/* Liste */}
          <div className="overflow-y-auto flex-1 divide-y divide-slate-50 max-h-80">
            {loading ? (
              <div className="flex items-center justify-center py-10 text-slate-300">
                <Loader2 size={20} className="animate-spin" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-slate-300">
                <Stethoscope size={24} />
                <p className="text-sm">Aucune notification</p>
              </div>
            ) : (
              notifications.map((notif) => {
                const { icon: Icon, color } = getIconConfig(notif.type);
                return (
                  <div
                    key={notif.id}
                    onClick={() => !notif.lu && markAsRead(notif.id)}
                    className={`flex items-start gap-3 px-4 py-3.5 cursor-pointer transition-colors hover:bg-slate-50
                      ${!notif.lu ? "bg-blue-50/25" : ""}`}
                  >
                    {/* Icône */}
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${color}`}>
                      <Icon size={14} />
                    </div>

                    {/* Contenu */}
                    <div className="flex-1 min-w-0">
                      <NotifMessage notif={notif} />
                      <p className="text-slate-300 text-xs mt-1">
                        {formatDate(notif.date_envoi)}
                      </p>
                    </div>

                    {/* Point non lu */}
                    {!notif.lu && (
                      <span className="w-2 h-2 rounded-full bg-navin-primary flex-shrink-0 mt-2" />
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer — compteur uniquement, plus de lien page */}
          {notifications.length > 0 && (
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 shrink-0 text-center">
              <p className="text-[11px] text-slate-400">
                {notifications.length} notification{notifications.length > 1 ? "s" : ""} au total
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}