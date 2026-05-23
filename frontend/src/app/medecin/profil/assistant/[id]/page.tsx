"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  User, Mail, Phone, MapPin, Briefcase, Clock, ArrowLeft,
} from "lucide-react";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import api from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const toAbsolute = (url?: string) => {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
};

interface AssistantProfil {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  specialite?: string;
  telephone?: string;
  adresse?: string;
  statut?: string;
  photo_url?: string;
  avatar_url?: string | null;}

export default function ProfilAssistantPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [profil, setProfil] = useState<AssistantProfil | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfil = async () => {
      try {
        const response = await api.get(`/assistants/${id}/profil`);
        setProfil(response.data);
      } catch (err) {
        console.error("Erreur chargement profil assistant:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfil();
  }, [id]);

  const display = (value: string | number | null | undefined): React.ReactNode => {
    if (!value || value === "string" || value === "") {
      return <span className="text-slate-300 italic text-xs">Non renseigné</span>;
    }
    return `${value}`;
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="ml-60 flex-1 flex items-center justify-center">
          <div className="text-slate-400 text-sm animate-pulse">Chargement...</div>
        </main>
      </div>
    );
  }

  if (!profil) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="ml-60 flex-1 flex items-center justify-center">
          <div className="text-red-400 text-sm">Profil introuvable.</div>
        </main>
      </div>
    );
  }

  const photoUrl = toAbsolute(profil.photo_url || "");

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="ml-60 flex-1 p-6">

        <div className="flex items-center justify-between mb-4">
          <button onClick={() => router.back()}
            className="flex items-center gap-2 text-slate-500 hover:text-navin-primary transition-colors text-sm">
            <ArrowLeft size={16} /> Retour
          </button>
          <NotificationPanel />
        </div>

        <div className="rounded-2xl bg-gradient-to-r from-navin-dark to-navin-primary p-8 mb-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white/5 -translate-y-1/2 translate-x-1/4" />
          <div className="relative flex items-center gap-6">
            <div className="w-24 h-24 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center border-2 border-white/30 flex-shrink-0 overflow-hidden">
              {photoUrl
                ? <img src={photoUrl} alt="Photo" className="w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                : <User size={44} className="text-white" />
              }
            </div>
            <div className="flex-1">
              <p className="text-white/60 text-sm font-medium uppercase tracking-widest mb-1">Assistant médical</p>
              <h1 className="text-3xl font-bold text-white mb-1">
                {profil.prenom} {profil.nom}
              </h1>
              {profil.specialite && (
                <p className="text-white/80 font-medium">{profil.specialite}</p>
              )}
              <div className="flex items-center gap-4 mt-3">
                <div className="flex items-center gap-2 text-white/70 text-sm">
                  <Mail size={14} />
                  <span>{profil.email}</span>
                </div>
                {profil.statut && (
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    profil.statut === "ACTIF" ? "bg-green-500/20 text-green-300" : "bg-red-500/20 text-red-300"
                  }`}>
                    {profil.statut === "ACTIF" ? "Actif" : "Suspendu"}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="card-navin">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-1 h-5 rounded-full bg-navin-primary" />
              <h3 className="text-base font-semibold text-navin-dark">Informations de contact</h3>
            </div>
            <div className="space-y-4">
              {[
                { icon: Mail,   label: "Email",     value: display(profil.email) },
                { icon: Phone,  label: "Téléphone", value: display(profil.telephone) },
                { icon: MapPin, label: "Adresse",   value: display(profil.adresse) },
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

          <div className="card-navin">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-1 h-5 rounded-full bg-navin-primary" />
              <h3 className="text-base font-semibold text-navin-dark">Informations professionnelles</h3>
            </div>
            <div className="space-y-4">
              {[
                { icon: Briefcase, label: "Spécialité", value: display(profil.specialite) },
                { icon: Clock,     label: "Statut",     value: display(profil.statut) },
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
      </main>
    </div>
  );
}