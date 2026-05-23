"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
    User, Building2, Mail, Phone, MapPin,
    Stethoscope, Award, Clock, FileText, Shield, ArrowLeft, Briefcase,
} from "lucide-react";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import docteurService from "@/services/docteurService";
import { assistantService } from "@/services/assistant.service";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const toAbsolute = (url?: string) => {
    if (!url) return "";
    if (url.startsWith("http")) return url;
    return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
};

export default function AssistantViewProfilPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const searchParams = useSearchParams();
    const role = (searchParams.get("role") || "DOCTEUR").toUpperCase();

    const [profil, setProfil] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchProfil = async () => {
            try {
                const data = role === "ASSISTANT"
                    ? await assistantService.getProfil(id)
                    : await docteurService.getProfil(id);
                setProfil(data);
            } catch (err) {
                console.error("Erreur chargement profil:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchProfil();
    }, [id, role]);

    const display = (value: string | number | null | undefined, unit = ""): React.ReactNode => {
        if (value === null || value === undefined || value === "" || value === "string" || value === "null") {
            return <span className="text-slate-300 italic text-xs">Non renseigné</span>;
        }
        return `${value}${unit}`;
    };

    if (loading) {
        return (
            <div className="flex min-h-screen bg-slate-50">
                <SidebarAssistante />
                <main className="ml-60 flex-1 flex items-center justify-center">
                    <div className="text-slate-400 text-sm animate-pulse">Chargement...</div>
                </main>
            </div>
        );
    }

    if (!profil) {
        return (
            <div className="flex min-h-screen bg-slate-50">
                <SidebarAssistante />
                <main className="ml-60 flex-1 flex items-center justify-center">
                    <div className="text-red-400 text-sm">Profil introuvable.</div>
                </main>
            </div>
        );
    }

    const isDoctor = role === "DOCTEUR";
    const photoUrl = toAbsolute(profil.photo_url || profil.avatar_url || "");

    return (
        <div className="flex min-h-screen bg-slate-50">
            <SidebarAssistante />
            <main className="ml-60 flex-1 p-6">

                <div className="flex items-center justify-between mb-4">
                    <button onClick={() => router.back()}
                        className="flex items-center gap-2 text-slate-500 hover:text-navin-primary transition-colors text-sm">
                        <ArrowLeft size={16} />
                        Retour
                    </button>
                    <NotificationPanel />
                </div>

                <div className="rounded-2xl bg-gradient-to-r from-navin-dark to-navin-primary p-8 mb-6 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white/5 -translate-y-1/2 translate-x-1/4" />
                    <div className="absolute bottom-0 left-1/3 w-40 h-40 rounded-full bg-white/5 translate-y-1/2" />
                    <div className="relative flex items-center gap-6">
                        <div className="w-24 h-24 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center border-2 border-white/30 flex-shrink-0 overflow-hidden">
                            {photoUrl
                                ? <img src={photoUrl} alt="Photo" className="w-full h-full object-cover"
                                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                                : <User size={44} className="text-white" />
                            }
                        </div>
                        <div className="flex-1">
                            <p className="text-white/60 text-sm font-medium uppercase tracking-widest mb-1">
                                {isDoctor ? "Médecin" : "Assistant médical"}
                            </p>
                            <h1 className="text-3xl font-bold text-white mb-1">
                                {isDoctor ? "Dr. " : ""}{profil.prenom} {profil.nom}
                            </h1>
                            <p className="text-white/80 font-medium">{profil.specialite}</p>
                            <div className="flex items-center gap-6 mt-3">
                                {isDoctor && profil.hopital && profil.hopital !== "string" && (
                                    <div className="flex items-center gap-2 text-white/70 text-sm">
                                        <Building2 size={14} />
                                        <span>{profil.hopital}</span>
                                    </div>
                                )}
                                <div className="flex items-center gap-2 text-white/70 text-sm">
                                    <Mail size={14} />
                                    <span>{profil.email}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {isDoctor ? (
                    <>
                        <div className="grid grid-cols-3 gap-4 mb-6">
                            {[
                                { icon: Clock, label: "Expérience", value: display(profil.experience, " ans") },
                                { icon: Shield, label: "Numéro RPPS", value: display(profil.rpps) },
                                { icon: Award, label: "Ordre", value: display(profil.ordre) },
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

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="card-navin">
                                <div className="flex items-center gap-2 mb-5">
                                    <div className="w-1 h-5 rounded-full bg-navin-primary" />
                                    <h3 className="text-base font-semibold text-navin-dark">Informations de contact</h3>
                                </div>
                                <div className="space-y-4">
                                    {[
                                        { icon: Mail, label: "Email", value: display(profil.email) },
                                        { icon: Phone, label: "Téléphone", value: display(profil.telephone) },
                                        { icon: MapPin, label: "Adresse", value: display(profil.addresse) },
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
                                        { icon: Award, label: "Numéro RPPS", value: display(profil.rpps) },
                                        { icon: Stethoscope, label: "Ordre des Médecins", value: display(profil.ordre) },
                                        { icon: Clock, label: "Années d'expérience", value: display(profil.experience, " ans") },
                                        { icon: FileText, label: "Description", value: display(profil.description) },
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
                    </>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="card-navin">
                            <div className="flex items-center gap-2 mb-5">
                                <div className="w-1 h-5 rounded-full bg-navin-primary" />
                                <h3 className="text-base font-semibold text-navin-dark">Informations de contact</h3>
                            </div>
                            <div className="space-y-4">
                                {[
                                    { icon: Mail, label: "Email", value: display(profil.email) },
                                    { icon: Phone, label: "Téléphone", value: display(profil.telephone) },
                                    { icon: MapPin, label: "Adresse", value: display(profil.addresse) },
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
                                    { icon: Stethoscope, label: "Spécialité", value: display(profil.specialite) },
                                    { icon: Briefcase, label: "Rôle", value: "Assistant médical" },
                                    { icon: Award, label: "Statut", value: display(profil.statut) },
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
                )}
            </main>
            <MessagesPanel />
        </div>
    );
}