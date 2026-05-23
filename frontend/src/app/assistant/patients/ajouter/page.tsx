"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import { User, Phone, Mail, MapPin, Briefcase, Stethoscope, Building2 } from "lucide-react";
import { assistantService } from "@/services/assistant.service";
import docteurService from "@/services/docteurService";

// ─── Inner component (uses useSearchParams) ───────────────────────────────────
function ContactProfileInner() {
    const { id } = useParams<{ id: string }>();
    const searchParams = useSearchParams();
    const role = searchParams.get("role");

    const [profil, setProfil] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

    const toAbsolutePhotoUrl = (url?: string): string => {
        if (!url) return "";
        if (url.startsWith("http://") || url.startsWith("https://")) return url;
        return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
    };

    useEffect(() => {
        const fetchProfil = async () => {
            try {
                let data;
                if (role === "DOCTEUR") {
                    data = await docteurService.getProfil(id);
                } else {
                    data = await assistantService.getProfil(id);
                }
                setProfil(data);
            } catch (error) {
                console.error("Erreur chargement profil contact:", error);
            } finally {
                setLoading(false);
            }
        };

        if (id) fetchProfil();
    }, [id, role]);

    if (loading) {
        return (
            <div className="flex min-h-screen bg-slate-50">
                <SidebarAssistante />
                <main className="ml-60 flex-1 p-8 flex items-center justify-center">
                    <p className="text-slate-400 animate-pulse">Chargement...</p>
                </main>
            </div>
        );
    }

    if (!profil) {
        return (
            <div className="flex min-h-screen bg-slate-50">
                <SidebarAssistante />
                <main className="ml-60 flex-1 p-8 flex items-center justify-center">
                    <p className="text-slate-400">Profil introuvable.</p>
                </main>
            </div>
        );
    }

    const prenom = profil?.prenom || "—";
    const nom = profil?.nom || "—";
    const initials = `${prenom[0] || ""}${nom[0] || ""}`.toUpperCase();
    const photoUrl = toAbsolutePhotoUrl(profil?.photo_url || "");

    return (
        <div className="flex min-h-screen bg-slate-50">
            <SidebarAssistante />
            <main className="ml-60 flex-1 p-8">

                <h1 className="text-2xl font-bold text-navin-dark mb-1">Profil du contact</h1>
                <p className="text-slate-400 text-sm mb-8">
                    {role === "DOCTEUR" ? "Médecin" : "Assistant médical"}
                </p>

                {/* Bannière */}
                <div className="card-navin mb-6 bg-gradient-to-r from-navin-dark to-navin-primary text-white p-8">
                    <div className="flex items-center gap-6">
                        <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0 backdrop-blur-sm border border-white/30 overflow-hidden">
                            {photoUrl ? (
                                <img src={photoUrl} alt="Photo" className="w-full h-full object-cover"
                                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                            ) : (
                                <span className="text-3xl font-bold text-white">{initials}</span>
                            )}
                        </div>
                        <div className="flex-1">
                            <h2 className="text-2xl font-bold text-white">{prenom} {nom}</h2>
                            <p className="text-white/70 text-sm mt-1">
                                {profil?.specialite || "Spécialité non renseignée"} · {role === "DOCTEUR" ? "Médecin" : "Assistant médical"}
                            </p>
                            <p className="text-white/50 text-xs mt-1">{profil?.email || "—"}</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-6">

                    {/* Informations de contact */}
                    <div className="card-navin">
                        <h3 className="font-bold text-navin-dark text-sm mb-4 flex items-center gap-2">
                            <Phone size={15} className="text-navin-primary" /> Informations de contact
                        </h3>
                        <div className="space-y-4">
                            {[
                                { icon: Mail, label: "Email", value: profil?.email || "Non renseigné" },
                                { icon: Phone, label: "Téléphone", value: profil?.telephone || "Non renseigné" },
                                { icon: MapPin, label: "Adresse", value: profil?.addresse || profil?.adresse || "Non renseignée" },
                            ].map((row) => (
                                <div key={row.label} className="flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-navin-light flex items-center justify-center flex-shrink-0">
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

                    {/* Informations professionnelles */}
                    <div className="card-navin">
                        <h3 className="font-bold text-navin-dark text-sm mb-4 flex items-center gap-2">
                            <Briefcase size={15} className="text-navin-primary" /> Informations professionnelles
                        </h3>
                        <div className="space-y-4">
                            {(role === "DOCTEUR" ? [
                                { icon: Stethoscope, label: "Spécialité", value: profil?.specialite || "—" },
                                { icon: Building2, label: "Hôpital", value: profil?.hopital || "—" },
                                { icon: Briefcase, label: "Expérience", value: profil?.experience ? `${profil.experience} ans` : "—" },
                                { icon: User, label: "RPPS", value: profil?.rpps || "—" },
                            ] : [
                                { icon: Stethoscope, label: "Spécialité", value: profil?.specialite || "—" },
                                { icon: Building2, label: "Rôle", value: "Assistant médical" },
                                { icon: User, label: "Statut", value: profil?.statut || "—" },
                            ]).map((row) => (
                                <div key={row.label} className="flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-navin-light flex items-center justify-center flex-shrink-0">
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

                </div>
            </main>
        </div>
    );
}

// ─── Page export with Suspense wrapper ───────────────────────────────────────
export default function ContactProfilePage() {
    return (
        <Suspense fallback={
            <div className="flex min-h-screen bg-slate-50 items-center justify-center">
                <p className="text-slate-400 animate-pulse">Chargement...</p>
            </div>
        }>
            <ContactProfileInner />
        </Suspense>
    );
}