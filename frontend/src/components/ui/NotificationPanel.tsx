"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  Bell, X, CheckCheck, Calendar, Clock,
  UserCheck, XCircle, Info, Loader2, Stethoscope, Search,
} from "lucide-react";
import notificationService, { Notification } from "@/services/notificationService";
import { authService } from "@/services/auth.service";
import {
  formatDateHeure,
  formatRelativeTime,
} from "@/lib/dateUtils";

// ── Icônes unifiées en bleu clair ─────────────────────────────────────────────
const getIconConfig = (type: string) => {
  switch (type) {
    case "NOUVELLE_DEMANDE_RDV":
      return { icon: Calendar,  color: "bg-navin-primary/10 text-navin-primary" };
    case "RAPPEL_RDV_NON_CONFIRME":
      return { icon: Clock,     color: "bg-navin-primary/10 text-navin-primary" };
    case "RDV_ANNULE_PATIENT":
      return { icon: XCircle,   color: "bg-navin-primary/10 text-navin-primary" };
    case "DEMANDE_ASSISTANT":
      return { icon: UserCheck, color: "bg-navin-primary/10 text-navin-primary" };
    case "REPONSE_DEMANDE_ASSISTANT":
      return { icon: UserCheck, color: "bg-navin-primary/10 text-navin-primary" };
    case "ASSISTANT_AJOUTE":
      return { icon: UserCheck, color: "bg-navin-primary/10 text-navin-primary" };
    default:
      return { icon: Info,      color: "bg-navin-primary/10 text-navin-primary" };
  }
};

// ── Messages ──────────────────────────────────────────────────────────────────
function NotifMessage({ notif }: { notif: Notification }) {
  switch (notif.type) {
    case "NOUVELLE_DEMANDE_RDV":
      return (
        <p className="text-sm leading-snug">
          <span className="font-bold text-navin-dark">Nouvelle demande de RDV</span>
          <br />
          <span className="text-slate-500 font-normal">{notif.message}</span>
        </p>
      );
    case "RAPPEL_RDV_NON_CONFIRME":
      return (
        <p className="text-sm leading-snug">
          <span className="font-bold text-navin-dark">⚠ Rappel — Action requise</span>
          <br />
          <span className="text-slate-500 font-normal">{notif.message}</span>
        </p>
      );
    case "RDV_ANNULE_PATIENT": {
      const motifMatch = notif.message.match(/Motif\s*:\s*(.+)/i);
      const motif = motifMatch ? motifMatch[1] : null;
      const base  = motif ? notif.message.replace(/Motif\s*:.+/i, "").trim() : notif.message;
      return (
        <p className="text-sm leading-snug">
          <span className="font-bold text-navin-dark">Rendez-vous annulé</span>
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
    case "ASSISTANT_AJOUTE":
      return (
        <p className="text-sm leading-snug">
          <span className="font-bold text-navin-dark">Nouveau membre d'équipe</span>
          <br />
          <span className="text-slate-500 font-normal">{notif.message}</span>
        </p>
      );
    default:
      return (
        <p className={`text-sm ${!notif.lu ? "font-bold text-navin-dark" : "font-medium text-slate-600"}`}>
          {notif.message}
        </p>
      );
  }
}

// ── Filtre date ────────────────────────────────────────────────────────────────
type DateFilter = "all" | "today" | "week";

const isInFilter = (dateStr: string | null | undefined, filter: DateFilter): boolean => {
  if (filter === "all") return true;
  if (!dateStr) return false;

  // Convertir la chaîne en Date
  const d = new Date(
    !dateStr.endsWith("Z") && !/[+-]\d{2}:\d{2}$/.test(dateStr)
      ? dateStr + "Z"
      : dateStr
  );

  if (Number.isNaN(d.getTime())) return false;

  const now = new Date();
  if (filter === "today") return d.toDateString() === now.toDateString();

  const weekAgo = new Date(now);
  weekAgo.setDate(now.getDate() - 7);
  return d >= weekAgo;
};

// ── Composant principal ────────────────────────────────────────────────────────
export default function NotificationPanel() {
  const [open,          setOpen]          = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [userId,        setUserId]        = useState<string>("");
  const [loading,       setLoading]       = useState(false);
  const [search,        setSearch]        = useState("");
  const [dateFilter,    setDateFilter]    = useState<DateFilter>("all");
  const panelRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const unreadCount = notifications.filter((n) => !n.lu).length;

  // ── Fonction pour parser dates (utilisée uniquement ici pour tri)
  const parseNotifDate = (dateStr: string | null | undefined): Date => {
    if (!dateStr) return new Date(0);
    return new Date(
      !dateStr.endsWith("Z") && !/[+-]\d{2}:\d{2}$/.test(dateStr)
        ? dateStr + "Z"
        : dateStr
    );
  };

  // ── Chargement ───────────────────────────────────────────────────────────────
  const load = async (uid: string) => {
    setLoading(true);
    try {
      const data = await notificationService.getAll(uid);
      const sorted = [...(data.notifications ?? [])].sort(
        (a, b) =>
          parseNotifDate(b.date_envoi).getTime() -
          parseNotifDate(a.date_envoi).getTime()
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

  useEffect(() => {
    if (open && userId) load(userId);
  }, [open]);

  useEffect(() => {
    if (!userId) return;
    const t = setInterval(() => load(userId), 60_000);
    return () => clearInterval(t);
  }, [userId]);

  // Real-time notifications via WebSocket
  useEffect(() => {
    if (!userId) return;
    const token = localStorage.getItem("auth_token") || "";
    const wsUrl = `${process.env.NEXT_PUBLIC_WS_URL || "ws://127.0.0.1:8000"}/api/v1/messages/ws/${userId}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type !== "notification") return;
        const incoming: Notification = {
          id: data.id,
          type: data.notif_type,
          message: data.message,
          lu: data.lu ?? false,
          date_envoi: data.date_envoi,
        };
        setNotifications((prev) => {
          if (prev.find((n) => n.id === incoming.id)) return prev;
          return [incoming, ...prev];
        });
      } catch { /* ignore malformed frames */ }
    };

    ws.onerror = () => {};

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [userId]);

  // ── Clic extérieur ───────────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ── Filtrage + recherche ─────────────────────────────────────────────────────
  const filtered = useMemo(
    () =>
      notifications.filter((n) => {
        const msg = (n.message ?? "").toString();
        const matchSearch = !search.trim() || msg.toLowerCase().includes(search.toLowerCase());
        const matchDate = isInFilter(n.date_envoi, dateFilter);
        return matchSearch && matchDate;
      }),
    [notifications, search, dateFilter]
  );

  // ── Actions ──────────────────────────────────────────────────────────────────
  const markAsRead = async (id: string) => {
    try {
      await notificationService.markAsRead(userId, id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, lu: true } : n))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead(userId);
      setNotifications((prev) => prev.map((n) => ({ ...n, lu: true })));
    } catch (err) {
      console.error(err);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="relative" ref={panelRef}>

      {/* Bouton Bell */}
      <button
        onClick={() => { setOpen((v) => !v); setSearch(""); }}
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
        <div
          className="absolute right-0 top-12 w-[380px] bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden flex flex-col"
          style={{ maxHeight: "calc(100vh - 100px)" }}
        >

          {/* Header */}
          <div className="bg-white border-b border-slate-100 px-5 py-4 flex items-center justify-between shrink-0">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Notifications</h3>
              <p className="text-slate-400 text-xs mt-0.5">
                {unreadCount > 0
                  ? `${unreadCount} non lue${unreadCount > 1 ? "s" : ""}`
                  : "Tout est à jour ✓"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="flex items-center gap-1 text-navin-primary hover:text-navin-dark text-xs transition-colors px-2 py-1 rounded-lg bg-navin-primary/10 hover:bg-navin-primary/20"
                >
                  <CheckCheck size={12} /> Tout lire
                </button>
              )}
              <button
                onClick={() => { setOpen(false); setSearch(""); }}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
              >
                <X size={14} className="text-slate-500" />
              </button>
            </div>
          </div>

          {/* Recherche + filtre */}
          <div className="px-4 pt-3 pb-2 border-b border-slate-100 space-y-2 shrink-0">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher une notification..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-gray-100 text-slate-700 placeholder-slate-400 focus:outline-none focus:border-navin-primary focus:bg-white transition"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="flex gap-1.5">
              {([
                { key: "all",   label: "Toutes" },
                { key: "today", label: "Aujourd'hui" },
                { key: "week",  label: "Cette semaine" },
              ] as { key: DateFilter; label: string }[]).map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setDateFilter(key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                    dateFilter === key
                      ? "bg-navin-primary text-white border-navin-primary"
                      : "bg-gray-100 text-slate-500 border-slate-200 hover:border-navin-primary hover:text-navin-primary"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Liste */}
          <div className="overflow-y-auto flex-1 divide-y divide-slate-50">
            {loading ? (
              <div className="flex items-center justify-center py-10 text-slate-300">
                <Loader2 size={20} className="animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-slate-300">
                <Stethoscope size={24} />
                <p className="text-sm">
                  {search ? "Aucun résultat" : "Aucune notification"}
                </p>
              </div>
            ) : (
              filtered.map((notif) => {
                const { icon: Icon, color } = getIconConfig(notif.type);
                return (
                  <div
                    key={notif.id}
                    onClick={() => !notif.lu && markAsRead(String(notif.id))}
                    className={`flex items-start gap-3 px-4 py-3.5 cursor-pointer transition-colors hover:bg-slate-50
                      ${!notif.lu ? "bg-navin-primary/5" : ""}`}
                  >
                    {/* Icône */}
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${color}`}>
                      <Icon size={14} />
                    </div>

                    {/* Contenu */}
                    <div className="flex-1 min-w-0">
                      <NotifMessage notif={notif} />
                      <p className="text-slate-400 text-[11px] mt-1 flex items-center gap-1">
                        <Clock size={10} className="text-slate-300" />
                        {formatDateHeure(notif.date_envoi)}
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

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 shrink-0 text-center">
              <p className="text-[11px] text-slate-400">
                {filtered.length} / {notifications.length} notification{notifications.length > 1 ? "s" : ""}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}