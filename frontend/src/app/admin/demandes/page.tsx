"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle, XCircle, Loader2, FileText, User,
  Building2, Award, IdCard, Eye, EyeOff, Clock, AlertCircle,
} from "lucide-react";
import api from "@/lib/api";

type Docteur = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  specialite: string;
  rpps: string;
  hopital: string;
  addresse: string;
  telephone: string;
  ordre: string;
  experience: number;
  description: string;
  statut: string;
  created_at: string;
  doc_diplome: string | null;
  doc_ordre_medecins: string | null;
  doc_passeport: string | null;
  doc_justificatif: string | null;
};

function DocLink({ url, label }: { url: string | null; label: string }) {
  if (!url) return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 text-slate-400 text-xs">
      <AlertCircle size={12} /> {label} — non fourni
    </div>
  );
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 rounded-lg bg-navin-light text-navin-primary text-xs font-medium hover:bg-navin-primary hover:text-white transition-colors">
      <FileText size={12} /> {label}
    </a>
  );
}

export default function DemandesAdminPage() {
  const [demandes, setDemandes] = useState<Docteur[]>([]);
  const [loading, setLoading]   = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error" | null; message: string }>({ type: null, message: "" });

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast({ type: null, message: "" }), 4000);
  };

  const fetchDemandes = async () => {
    try {
      const res = await api.get("/admin/demandes-medecins");
      setDemandes(res.data);
    } catch {
      showToast("error", "Impossible de charger les demandes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDemandes(); }, []);

  const handleAccepter = async (id: string, nom: string) => {
    setProcessing(id);
    try {
      await api.post(`/admin/accepter-medecin/${id}`);
      showToast("success", `Dr. ${nom} accepté avec succès.`);
      setDemandes((prev) => prev.filter((d) => d.id !== id));
    } catch {
      showToast("error", "Erreur lors de l'acceptation.");
    } finally {
      setProcessing(null);
    }
  };

  const handleRejeter = async (id: string, nom: string) => {
    if (!confirm(`Rejeter et supprimer Dr. ${nom} définitivement ?`)) return;
    setProcessing(id);
    try {
      await api.delete(`/admin/rejeter-medecin/${id}`);
      showToast("success", `Dr. ${nom} rejeté et supprimé.`);
      setDemandes((prev) => prev.filter((d) => d.id !== id));
    } catch {
      showToast("error", "Erreur lors du rejet.");
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">

      {/* Toast */}
      {toast.type && (
        <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border max-w-sm ${
          toast.type === "success" ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"
        }`}>
          {toast.type === "success"
            ? <CheckCircle size={18} className="text-green-500 flex-shrink-0" />
            : <XCircle    size={18} className="text-red-500 flex-shrink-0" />}
          <p className="text-sm font-medium">{toast.message}</p>
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800">Demandes de vérification</h1>
        <p className="text-slate-500 text-sm mt-1">
          {demandes.length} médecin{demandes.length !== 1 ? "s" : ""} en attente de vérification
        </p>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex justify-center items-center py-20">
          <Loader2 size={32} className="animate-spin text-navin-primary" />
        </div>
      )}

      {/* Empty */}
      {!loading && demandes.length === 0 && (
        <div className="text-center py-20 text-slate-400">
          <CheckCircle size={48} className="mx-auto mb-4 text-green-300" />
          <p className="font-medium text-lg">Aucune demande en attente</p>
          <p className="text-sm mt-1">Toutes les inscriptions ont été traitées.</p>
        </div>
      )}

      {/* Liste */}
      {!loading && demandes.length > 0 && (
        <div className="space-y-4">
          {demandes.map((d) => (
            <div key={d.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">

              {/* Header carte */}
              <div className="flex items-center justify-between p-5">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-navin-light flex items-center justify-center">
                    <span className="font-bold text-navin-primary">{d.prenom[0]}{d.nom[0]}</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800">Dr. {d.prenom} {d.nom}</h3>
                    <p className="text-sm text-slate-500">{d.specialite} — {d.hopital}</p>
                    <p className="text-xs text-slate-400">{d.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-medium flex items-center gap-1">
                    <Clock size={11} /> En attente
                  </span>
                  <button
                    onClick={() => setExpanded(expanded === d.id ? null : d.id)}
                    className="btn-navin-outline text-xs px-3 py-1.5 flex items-center gap-1"
                  >
                    {expanded === d.id ? <EyeOff size={13} /> : <Eye size={13} />}
                    {expanded === d.id ? "Masquer" : "Voir détails"}
                  </button>
                </div>
              </div>

              {/* Détails expandables */}
              {expanded === d.id && (
                <div className="border-t border-slate-100 p-5 space-y-5">

                  {/* Infos professionnelles */}
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Informations professionnelles</p>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                      <div className="flex items-center gap-2 text-slate-600">
                        <IdCard size={14} className="text-navin-primary" />
                        <span>RPPS : <strong>{d.rpps}</strong></span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600">
                        <Building2 size={14} className="text-navin-primary" />
                        <span>{d.hopital}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600">
                        <Award size={14} className="text-navin-primary" />
                        <span>Ordre : {d.ordre}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600">
                        <User size={14} className="text-navin-primary" />
                        <span>{d.experience} ans d'expérience</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600 col-span-2">
                        <span className="text-slate-400">📍</span>
                        <span>{d.addresse}</span>
                      </div>
                    </div>
                    {d.description && (
                      <p className="mt-3 text-sm text-slate-500 bg-slate-50 rounded-xl p-3 italic">
                        "{d.description}"
                      </p>
                    )}
                  </div>

                  {/* Documents */}
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Documents soumis</p>
                    <div className="grid grid-cols-2 gap-2">
                      <DocLink url={d.doc_diplome}        label="📜 Diplôme de médecine" />
                      <DocLink url={d.doc_ordre_medecins} label="🏛️ Attestation Ordre" />
                      <DocLink url={d.doc_passeport}      label="🛂 Passeport" />
                      <DocLink url={d.doc_justificatif}   label="🏥 Justificatif d'exercice" />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-3 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => handleAccepter(d.id, `${d.prenom} ${d.nom}`)}
                      disabled={processing === d.id}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-green-500 hover:bg-green-600 text-white font-medium text-sm transition-colors disabled:opacity-40"
                    >
                      {processing === d.id
                        ? <Loader2 size={16} className="animate-spin" />
                        : <CheckCircle size={16} />}
                      Accepter le médecin
                    </button>
                    <button
                      onClick={() => handleRejeter(d.id, `${d.prenom} ${d.nom}`)}
                      disabled={processing === d.id}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-medium text-sm transition-colors disabled:opacity-40"
                    >
                      {processing === d.id
                        ? <Loader2 size={16} className="animate-spin" />
                        : <XCircle size={16} />}
                      Rejeter & supprimer
                    </button>
                  </div>

                </div>
              )}

            </div>
          ))}
        </div>
      )}
    </div>
  );
}