"use client";

import { useState, useEffect, useRef } from "react";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import NotificationPanel from "@/components/ui/NotificationPanel";
import {
  Phone, Mail, MapPin, Briefcase,
  CalendarCheck, MessageSquare, Activity, Star, Building2, Stethoscope,
  Camera, Loader2
} from "lucide-react";
import MessagesPanel from "@/components/ui/MessagesPanel";
import { assistantService } from "@/services/assistant.service";
import docteurService from "@/services/docteurService";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const toAbsoluteUrl = (url?: string): string => {
  if (!url) return "";
  if (url.startsWith("blob:") || url.startsWith("http")) return url;
  return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
};

const getActivityIcon = (type: string) => {
  switch (type) {
    case "DEMANDE_ASSISTANT":
    case "REPONSE_DEMANDE_ASSISTANT": return { icon: CalendarCheck, color: "bg-green-100 text-green-600" };
    case "MESSAGE": return { icon: MessageSquare, color: "bg-blue-100 text-blue-600" };
    default: return { icon: Activity, color: "bg-purple-100 text-purple-600" };
  }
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

export default function AssistantProfilePage() {
  const [profil, setProfil] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [photoUrl, setPhotoUrl] = useState("");
  const [doctorName, setDoctorName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchProfil = async () => {
      try {
        const user = JSON.parse(localStorage.getItem("user") || "{}");
        if (!user?.user_id) return;

        const data = await assistantService.getProfil(user.user_id);
        setProfil(data);

        const rawPhoto = data?.photo_url || data?.avatar_url || data?.photoUrl || "";
        if (rawPhoto) {
          const absolute = toAbsoluteUrl(rawPhoto);
          setPhotoUrl(`${absolute.split("?")[0]}?t=${Date.now()}`);
        }

        if (data?.doctor_related_id) {
          try {
            const doc = await docteurService.getProfil(data.doctor_related_id);
            setDoctorName(`Dr. ${doc.prenom} ${doc.nom}`);
          } catch {
            setDoctorName(null);
          }
        }

        // ── Activité récente depuis notifications ──────────────────────────
        try {
          const res = await fetch(`${API_BASE}/api/v1/notifications/${user.user_id}/notifications`, {
            headers: { Authorization: `Bearer ${localStorage.getItem("auth_token") || localStorage.getItem("access_token") || localStorage.getItem("token") || ""}` },
          });
          if (res.ok) {
            const notifs = await res.json();
            const activity = (notifs?.notifications || notifs || [])
              .slice(0, 5)
              .map((n: any) => {
                const { icon, color } = getActivityIcon(n.type);
                return { icon, color, text: n.message, meta: timeAgo(n.date_envoi) };
              });
            setRecentActivity(activity);
          }
        } catch {
          setRecentActivity([]);
        }

      } catch (error) {
        console.error("Erreur chargement profil:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfil();
  }, []);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  if (!user?.user_id) return;

  setUploading(true);
  try {
    const formData = new FormData();
    formData.append("photo", file);

    const res = await fetch(`${API_BASE}/api/v1/assistants/${user.user_id}/photo`, {
      method: "POST",
      headers: { Authorization: `Bearer ${localStorage.getItem("auth_token") || ""}` },
      body: formData,
    });

    if (!res.ok) throw new Error("Erreur upload");
    const data = await res.json();
    const newUrl = toAbsoluteUrl(data.avatar_url || data.photo_url || "");
    const urlWithCache = `${newUrl.split("?")[0]}?t=${Date.now()}`;

    // ✅ 1 — Met à jour l'affichage local
    setPhotoUrl(urlWithCache);

    // ✅ 2 — Met à jour le localStorage pour que la sidebar lise la nouvelle URL
    const updatedUser = { ...user, avatar_url: newUrl };
    localStorage.setItem("user", JSON.stringify(updatedUser));

    // ✅ 3 — Dispatche l'événement que la sidebar écoute déjà
    window.dispatchEvent(new Event("avatar-updated"));

  } catch (err) {
    console.error("Erreur upload photo:", err);
  } finally {
    setUploading(false);
  }
};

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <SidebarAssistante />
        <main className="ml-60 flex-1 p-8 flex items-center justify-center">
          <p className="text-slate-400">Chargement...</p>
        </main>
      </div>
    );
  }

  const prenom = profil?.prenom || "—";
  const nom = profil?.nom || "—";
  const initials = `${prenom[0] || ""}${nom[0] || ""}`.toUpperCase();

  return (
      <div className="flex min-h-screen bg-slate-50">
        <SidebarAssistante />

        <main className="ml-60 flex-1 p-8">

          {/* ── Header ── */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-navin-dark">Mon profil</h1>
              <p className="text-slate-400 text-sm mt-0.5">
                Gérez vos informations personnelles et professionnelles
              </p>
            </div>
            <div className="flex items-center gap-3">
              <NotificationPanel />
            </div>
          </div>

          {/* ── Banner ── */}
          <div className="card-navin mb-6 bg-gradient-to-r from-navin-dark to-navin-primary text-white p-8">
            <div className="flex items-center gap-6">

              {/* Avatar avec upload */}
              <div className="relative group flex-shrink-0">
                <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-sm border border-white/30 overflow-hidden">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="Photo de profil"
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  ) : (
                    <span className="text-3xl font-bold text-white">{initials}</span>
                  )}
                </div>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="absolute inset-0 rounded-2xl bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  {uploading
                    ? <Loader2 size={20} className="text-white animate-spin" />
                    : <Camera size={20} className="text-white" />
                  }
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handlePhotoChange}
                />
              </div>

              <div className="flex-1">
                <h2 className="text-2xl font-bold text-white">{prenom} {nom}</h2>
                <p className="text-white/70 text-sm mt-1">
                  {profil?.specialite || "Spécialité non renseignée"} · Assistant médical
                </p>
                <p className="text-white/50 text-xs mt-1">{profil?.email || "—"}</p>
              </div>

              {/* ✅ Statut supprimé ici */}
              <div className="flex gap-6">
                {[
                  { label: "Spécialité", value: profil?.specialite || "—" },
                  { label: "Rôle",       value: "Assistant" },
                ].map((s) => (
                  <div key={s.label} className="text-center">
                    <p className="text-sm font-bold text-white">{s.value}</p>
                    <p className="text-white/60 text-xs mt-1">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── Cards ── */}
          <div className="grid grid-cols-3 gap-6">

            {/* Contact */}
            <div className="card-navin">
              <h3 className="font-bold text-navin-dark text-sm mb-4 flex items-center gap-2">
                <Phone size={15} className="text-navin-primary" /> Informations de contact
              </h3>
              <div className="space-y-4">
                {[
                  { icon: Mail,   label: "Email",     value: profil?.email     || "Non renseigné" },
                  { icon: Phone,  label: "Téléphone", value: profil?.telephone || "Non renseigné" },
                  { icon: MapPin, label: "Adresse",   value: profil?.adresse   || "Non renseignée" },
                ].map((row) => (
                  <div key={row.label} className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-navin-light flex items-center justify-center flex-shrink-0 mt-0.5">
                      <row.icon size={14} className="text-navin-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400">{row.label}</p>
                      <p className="text-sm font-semibold text-slate-700 break-words">{row.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pro — ✅ Statut demande supprimé */}
            <div className="card-navin">
              <h3 className="font-bold text-navin-dark text-sm mb-4 flex items-center gap-2">
                <Briefcase size={15} className="text-navin-primary" /> Informations professionnelles
              </h3>
              <div className="space-y-4">
                {[
                  { icon: Stethoscope, label: "Spécialité",      value: profil?.specialite || "Non renseignée" },
                  { icon: Building2,   label: "Rôle",            value: "Assistant médical" },
                  {
                    icon: Briefcase,
                    label: "Médecin associé",
                    value: profil?.statut === "ACTIF"
                      ? (doctorName ?? "Lié")
                      : profil?.doctor_related_id && profil?.statut === "SUSPENDU"
                        ? "Compte suspendu"
                        : "Non lié",
                  },
                ].map((row) => (
                  <div key={row.label} className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-navin-light flex items-center justify-center flex-shrink-0 mt-0.5">
                      <row.icon size={14} className="text-navin-primary" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">{row.label}</p>
                      <p className="text-sm font-semibold text-slate-700">{row.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Activité récente dynamique */}
            <div className="card-navin">
              <h3 className="font-bold text-navin-dark text-sm mb-4 flex items-center gap-2">
                <Activity size={15} className="text-navin-primary" /> Activité récente
              </h3>
              {recentActivity.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">Aucune activité récente</p>
              ) : (
                <div className="relative">
                  <div className="absolute left-3.5 top-0 bottom-0 w-px bg-slate-100" />
                  <div className="space-y-4">
                    {recentActivity.map((item, i) => (
                      <div key={i} className="flex items-start gap-3 relative">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 z-10 ${item.color}`}>
                          <item.icon size={12} />
                        </div>
                        <div className="min-w-0 pt-0.5">
                          <p className="text-xs font-semibold text-slate-700 leading-snug">{item.text}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{item.meta}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </div>
        </main>
        <MessagesPanel />
      </div>
  );
}