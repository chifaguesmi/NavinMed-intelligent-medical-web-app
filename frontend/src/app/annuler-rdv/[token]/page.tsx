"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import api from "@/lib/api";

type RdvInfo = {
    patient_nom: string;
    docteur_nom?: string;
    date_heure: string;
    motif: string;
    docteur_id: string;
};

export default function AnnulerRdvPage() {
    const { token } = useParams<{ token: string }>();
    const router = useRouter();

    const [step, setStep] = useState<"loading" | "confirm" | "success" | "already" | "error">("loading");
    const [rdvInfo, setRdvInfo] = useState<RdvInfo | null>(null);
    const [motifAnnulation, setMotifAnnulation] = useState("");
    const [cancelling, setCancelling] = useState(false);
    const [message, setMessage] = useState("");

    useEffect(() => {
        // Récupérer les infos du RDV via le token
        api.get(`/rendez-vous/info-token/${token}`)
            .then((res) => {
                setRdvInfo(res.data);
                setStep("confirm");
            })
            .catch((err) => {
                const detail = err.response?.data?.detail || "";
                if (detail.includes("déjà annulé")) setStep("already");
                else setStep("error");
                setMessage(detail);
            });
    }, [token]);

    const handleAnnuler = async () => {
        if (!motifAnnulation.trim()) return;
        setCancelling(true);
        try {
            await api.post(`/rendez-vous/annuler/${token}`, {
                motif_annulation: motifAnnulation,
            });
            setStep("success");
        } catch (err: any) {
            const detail = err.response?.data?.detail || "";
            if (detail.includes("déjà annulé")) setStep("already");
            else { setStep("error"); setMessage(detail); }
        } finally {
            setCancelling(false);
        }
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString("fr-FR", {
            weekday: "long", year: "numeric", month: "long", day: "numeric",
            hour: "2-digit", minute: "2-digit",
        });
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
            {/* Header */}
            <div className="bg-white border-b border-slate-100 shadow-sm">
                <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                        <svg width="16" height="16" fill="none" viewBox="0 0 24 24">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z" fill="white" />
                        </svg>
                    </div>
                    <span className="font-bold text-slate-800 text-lg">NavinMed</span>
                    <span className="text-slate-300 mx-2">|</span>
                    <span className="text-slate-500 text-sm">Gestion de rendez-vous</span>
                </div>
            </div>

            <div className="max-w-2xl mx-auto px-6 py-12">

                {/* Loading */}
                {step === "loading" && (
                    <div className="text-center py-20">
                        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4" />
                        <p className="text-slate-500">Chargement de votre rendez-vous...</p>
                    </div>
                )}

                {/* Confirm — page principale */}
                {step === "confirm" && rdvInfo && (
                    <div className="space-y-6">
                        {/* Hero card médecin */}
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-8 flex items-center gap-6">
                                {/* Avatar médecin */}
                                <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0 border-2 border-white/30">
                                    <svg width="40" height="40" fill="none" viewBox="0 0 24 24">
                                        <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" fill="white" />
                                    </svg>
                                </div>
                                <div>
                                    <p className="text-blue-100 text-sm font-medium mb-1">Rendez-vous avec</p>
                                    <h2 className="text-white text-2xl font-bold">
                                        {rdvInfo.docteur_nom || "Votre médecin"}
                                    </h2>
                                    <p className="text-blue-100 text-sm mt-1">NavinMed — Plateforme médicale</p>
                                </div>
                            </div>

                            {/* Infos RDV */}
                            <div className="px-8 py-6 space-y-4">
                                <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wider">
                                    Détails du rendez-vous
                                </h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-slate-50 rounded-xl p-4">
                                        <p className="text-xs text-slate-400 mb-1">Patient</p>
                                        <p className="font-semibold text-slate-800">{rdvInfo.patient_nom}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-4">
                                        <p className="text-xs text-slate-400 mb-1">Date & Heure</p>
                                        <p className="font-semibold text-slate-800 text-sm">{formatDate(rdvInfo.date_heure)}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-4 col-span-2">
                                        <p className="text-xs text-slate-400 mb-1">Motif de consultation</p>
                                        <p className="font-semibold text-slate-800">{rdvInfo.motif}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Formulaire annulation */}
                        <div className="bg-white rounded-2xl shadow-sm border border-red-100 p-8">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                                    <svg width="20" height="20" fill="none" viewBox="0 0 24 24">
                                        <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" fill="#ef4444" />
                                    </svg>
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-800">Annuler ce rendez-vous</h3>
                                    <p className="text-xs text-slate-400">Veuillez indiquer la raison de votre annulation</p>
                                </div>
                            </div>

                            <div className="mb-5">
                                <label className="block text-sm font-semibold text-slate-700 mb-2">
                                    Motif d'annulation <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    rows={4}
                                    value={motifAnnulation}
                                    onChange={(e) => setMotifAnnulation(e.target.value)}
                                    placeholder="Ex: Empêchement personnel, changement de planning, etc."
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-red-300 focus:border-red-300 text-sm text-slate-700 resize-none transition-all"
                                />
                                {!motifAnnulation.trim() && (
                                    <p className="text-xs text-slate-400 mt-1">Ce champ est obligatoire</p>
                                )}
                            </div>

                            <button
                                onClick={handleAnnuler}
                                disabled={!motifAnnulation.trim() || cancelling}
                                className="w-full py-3.5 rounded-xl bg-red-500 hover:bg-red-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-sm transition-all flex items-center justify-center gap-2"
                            >
                                {cancelling ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        Annulation en cours...
                                    </>
                                ) : (
                                    "Confirmer l'annulation"
                                )}
                            </button>
                        </div>
                    </div>
                )}

                {/* Success */}
                {step === "success" && rdvInfo && (
                    <div className="space-y-6">
                        <div className="bg-white rounded-2xl shadow-sm border border-green-100 p-10 text-center">
                            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-5">
                                <svg width="36" height="36" fill="none" viewBox="0 0 24 24">
                                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="#22c55e" />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-bold text-slate-800 mb-2">Rendez-vous annulé</h2>
                            <p className="text-slate-500 mb-1">Votre rendez-vous a été annulé avec succès.</p>
                            <p className="text-slate-400 text-sm">Votre médecin a été informé de votre annulation.</p>
                        </div>

                        {/* Disponibilités */}
                        <div className="bg-white rounded-2xl shadow-sm border border-blue-100 p-8">
                            <h3 className="font-bold text-slate-800 mb-2">Besoin d'un autre rendez-vous ?</h3>
                            <p className="text-slate-500 text-sm mb-5">
                                Vous pouvez reprendre un rendez-vous avec votre médecin directement depuis notre espace patient.
                            </p>
                            <button
                                onClick={() => router.push("/#appointment")}
                                className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-all"
                            >
                                Prendre un nouveau rendez-vous →
                            </button>
                        </div>
                    </div>
                )}

                {/* Already cancelled */}
                {step === "already" && (
                    <div className="bg-white rounded-2xl shadow-sm border border-amber-100 p-10 text-center">
                        <div className="w-20 h-20 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-5">
                            <span className="text-4xl">⚠️</span>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-800 mb-2">Déjà annulé</h2>
                        <p className="text-slate-500">Ce rendez-vous a déjà été annulé.</p>
                        <button
                            onClick={() => router.push("/#appointment")}
                            className="mt-6 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-all"
                        >
                            Prendre un nouveau rendez-vous →
                        </button>
                    </div>
                )}

                {/* Error */}
                {step === "error" && (
                    <div className="bg-white rounded-2xl shadow-sm border border-red-100 p-10 text-center">
                        <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-5">
                            <span className="text-4xl">❌</span>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-800 mb-2">Lien invalide</h2>
                        <p className="text-slate-500">{message || "Ce lien est invalide ou a déjà été utilisé."}</p>
                    </div>
                )}

            </div>
        </div>
    );
}