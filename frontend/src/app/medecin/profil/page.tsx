"use client";

import { useEffect, useState, useCallback } from "react";
import {
  User, Building2, Mail, Phone, MapPin, Pencil,
  Stethoscope, Award, Clock, FileText, Shield, PenLine, Stamp,
} from "lucide-react";
import Sidebar from "@/components/layout/Sidebar";
import Link from "next/link";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import docteurService, { DocteurProfil } from "@/services/docteurService";
import { authService } from "@/services/auth.service";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const toAbsolute = (url?: string) => {
  if (!url || url === "string") return "";
  if (url.startsWith("http")) return url;
  return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
};

export default function MedecinProfilPage() {
  const [profil,  setProfil]  = useState<DocteurProfil | null>(null);
  const [loading, setLoading] = useState(true);

  const handleAvatarUpload = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(`${API_BASE}/api/v1/auth/me/avatar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${localStorage.getItem("auth_token")}` },
      body: formData,
    });
    const data = await response.json();
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    localStorage.setItem("user", JSON.stringify({ ...user, avatar_url: data.avatar_url }));
    setProfil((prev) => prev ? { ...prev, avatar_url: data.avatar_url } : prev);
  };

  const fetchProfil = useCallback(async () => {
    try {
      const user = authService.getCurrentUser();
      const data = await docteurService.getProfil(user.user_id);
      setProfil(data);
    } catch (err) {
      console.error("Erreur chargement profil:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfil();
    window.addEventListener("focus", fetchProfil);
    return () => window.removeEventListener("focus", fetchProfil);
  }, [fetchProfil]);

  const display = (value: string | number | null | undefined, unit = ""): React.ReactNode => {
    if (!value || value === "string" || value === "" || value === "null")
      return <span className="text-slate-300 italic text-xs">À remplir</span>;
    return `${value}${unit}`;
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="ml-60 flex-1 flex items-center justify-center">
          <div className="text-slate-400 text-sm animate-pulse">Chargement du profil...</div>
        </main>
      </div>
    );
  }

  if (!profil) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="ml-60 flex-1 flex items-center justify-center">
          <div className="text-red-400 text-sm">Impossible de charger le profil.</div>
        </main>
      </div>
    );
  }

  const signatureUrl = toAbsolute(profil.signature_url);
  const cachetUrl    = toAbsolute(profil.cachet_url);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="ml-60 flex-1 p-6">

        <div className="flex justify-end mb-4">
          <NotificationPanel />
        </div>

        {/* Hero */}
        <div className="rounded-2xl bg-gradient-to-r from-navin-dark to-navin-primary p-8 mb-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white/5 -translate-y-1/2 translate-x-1/4" />
          <div className="absolute bottom-0 left-1/3 w-40 h-40 rounded-full bg-white/5 translate-y-1/2" />
          <div className="relative flex items-center gap-6">
            <label className="w-24 h-24 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center border-2 border-white/30 flex-shrink-0 overflow-hidden cursor-pointer group relative">
              {profil.avatar_url && profil.avatar_url !== "string"
                ? <img src={profil.avatar_url} alt="Photo" className="w-full h-full object-cover" />
                : <User size={44} className="text-white" />}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-2xl">
                <Pencil size={18} className="text-white" />
              </div>
              <input type="file" accept="image/*" className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  await handleAvatarUpload(file);
                }} />
            </label>
            <div className="flex-1">
              <p className="text-white/60 text-sm font-medium uppercase tracking-widest mb-1">Médecin</p>
              <h1 className="text-3xl font-bold text-white mb-1">Dr. {profil.prenom} {profil.nom}</h1>
              <p className="text-white/80 font-medium">{profil.specialite}</p>
              <div className="flex items-center gap-6 mt-3">
                {profil.hopital && profil.hopital !== "string" && (
                  <div className="flex items-center gap-2 text-white/70 text-sm">
                    <Building2 size={14} /><span>{profil.hopital}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-white/70 text-sm">
                  <Mail size={14} /><span>{profil.email}</span>
                </div>
              </div>
            </div>
            <Link href="/medecin/modifier-profil"
              className="flex items-center gap-2 bg-white text-navin-dark px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-white/90 transition-colors flex-shrink-0">
              <Pencil size={14} /> Modifier le profil
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { icon: Clock,   label: "Expérience",  value: display(profil.experience, " ans") },
            { icon: Shield,  label: "Numéro RPPS", value: display(profil.rpps) },
            { icon: Award,   label: "Gouvernorat", value: display(profil.ordre) },
          ].map((stat) => (
            <div key={stat.label} className="card-navin flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0">
                <stat.icon size={18} className="text-navin-primary" />
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wide font-medium">{stat.label}</p>
                <p className="text-sm font-semibold text-navin-dark mt-0.5">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Mode assistant */}
        <div className="mb-6">
          <div className="card-navin flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${profil.mode_assistant ? "bg-green-400" : "bg-slate-300"}`} />
            <p className="text-sm font-medium text-navin-dark">
              Mode assistant :
              <span className={`ml-2 font-semibold ${profil.mode_assistant ? "text-green-500" : "text-slate-400"}`}>
                {profil.mode_assistant
                  ? "Activé — l'assistant gère les rendez-vous"
                  : "Désactivé — vous gérez les rendez-vous"}
              </span>
            </p>
            <Link href="/medecin/modifier-profil" className="ml-auto text-xs text-navin-primary hover:underline">
              Modifier
            </Link>
          </div>
        </div>

        {/* Info grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* Contact */}
          <div className="card-navin">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-1 h-5 rounded-full bg-navin-primary" />
              <h3 className="text-base font-semibold text-navin-dark">Informations de contact</h3>
            </div>
            <div className="space-y-4">
              {[
                { icon: Mail,   label: "Email",      value: display(profil.email) },
                { icon: Phone,  label: "Téléphone",  value: display(profil.telephone) },
                { icon: MapPin, label: "Adresse",    value: display(profil.addresse) },
                { icon: Award,  label: "Gouvernorat", value: display(profil.ordre) },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-navin-light/50 transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-white shadow-sm flex items-center justify-center flex-shrink-0 border border-slate-100">
                    <item.icon size={15} className="text-navin-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400 font-medium">{item.label}</p>
                    <p className="text-sm text-navin-dark font-medium truncate">{item.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Professionnel */}
          <div className="card-navin">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-1 h-5 rounded-full bg-navin-primary" />
              <h3 className="text-base font-semibold text-navin-dark">Informations professionnelles</h3>
            </div>
            <div className="space-y-4">
              {[
                { icon: Award,      label: "Numéro RPPS",        value: display(profil.rpps) },
                { icon: Stethoscope, label: "Spécialité",        value: display(profil.specialite) },
                { icon: Clock,      label: "Années d'expérience", value: display(profil.experience, " ans") },
                { icon: FileText,   label: "Description",        value: display(profil.description) },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-navin-light/50 transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-white shadow-sm flex items-center justify-center flex-shrink-0 border border-slate-100">
                    <item.icon size={15} className="text-navin-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400 font-medium">{item.label}</p>
                    <p className="text-sm text-navin-dark font-medium truncate">{item.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── SECTION PRIVÉE: Signature + Cachet (owner only) ── */}
        <div className="card-navin border-2 border-dashed border-navin-primary/30 bg-navin-light/10">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-1 h-5 rounded-full bg-navin-primary" />
            <h3 className="text-base font-semibold text-navin-dark">Documents privés</h3>
            <span className="ml-2 text-[10px] bg-navin-primary/10 text-navin-primary font-semibold px-2 py-0.5 rounded-full">
              🔒 Visible uniquement par vous
            </span>
            <Link href="/medecin/modifier-profil"
              className="ml-auto text-xs text-navin-primary hover:underline flex items-center gap-1">
              <Pencil size={11} /> Modifier
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-6">
            {/* Signature */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <PenLine size={14} className="text-navin-primary" />
                <p className="text-sm font-semibold text-navin-dark">Signature</p>
              </div>
              {signatureUrl ? (
                <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-center justify-center min-h-[100px] shadow-sm">
                  <img src={signatureUrl} alt="Signature" className="max-h-20 object-contain"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                </div>
              ) : (
                <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                  <PenLine size={22} className="mx-auto mb-2 text-slate-300" />
                  <p className="text-xs text-slate-400">Aucune signature enregistrée</p>
                  <Link href="/medecin/modifier-profil"
                    className="text-xs text-navin-primary font-medium hover:underline mt-1 inline-block">
                    Ajouter →
                  </Link>
                </div>
              )}
            </div>

            {/* Cachet */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Stamp size={14} className="text-navin-primary" />
                <p className="text-sm font-semibold text-navin-dark">Cachet du cabinet</p>
              </div>
              {cachetUrl ? (
                <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-center justify-center min-h-[100px] shadow-sm">
                  <img src={cachetUrl} alt="Cachet" className="max-h-20 object-contain"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                </div>
              ) : (
                <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                  <Stamp size={22} className="mx-auto mb-2 text-slate-300" />
                  <p className="text-xs text-slate-400">Aucun cachet enregistré</p>
                  <Link href="/medecin/modifier-profil"
                    className="text-xs text-navin-primary font-medium hover:underline mt-1 inline-block">
                    Ajouter →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

      </main>
      <MessagesPanel />
    </div>
  );
}