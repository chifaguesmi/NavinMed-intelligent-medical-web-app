"use client";

import { useState } from "react";
import {
  X, UserPlus, Mail, User, Phone, CheckCircle2, XCircle, Loader2, AlertCircle,
} from "lucide-react";
import api from "@/lib/api";

interface Props {
  docteurId: string;
  onClose: () => void;
  onSuccess: () => void;
}

const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

export default function AjouterSecretaireModal({ docteurId, onClose, onSuccess }: Props) {
  const [form, setForm] = useState({ nom: "", prenom: "", email: "", telephone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    if (type === "error") setTimeout(() => setToast(null), 5000);
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.nom.trim()) e.nom = "Nom requis.";
    if (!form.prenom.trim()) e.prenom = "Prénom requis.";
    if (!form.email.trim()) e.email = "Email requis.";
    else if (!isValidEmail(form.email)) e.email = "Format email invalide.";
    if (!form.telephone.trim()) e.telephone = "Téléphone requis.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setToast(null);
    try {
      await api.post(`/assistants/docteur/${docteurId}/ajouter-secretaire`, {
        nom: form.nom.trim(),
        prenom: form.prenom.trim(),
        email: form.email.trim(),
        telephone: form.telephone.trim() || null,
      });

      showToast("success", `Compte créé pour ${form.prenom} ${form.nom}. Un email avec ses accès a été envoyé.`);
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 2500);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      // Mettre l'erreur email directement sous le champ email si c'est une erreur d'email
      if (typeof detail === "string" && detail.toLowerCase().includes("email")) {
        setErrors(prev => ({ ...prev, email: detail }));
      } else {
        showToast("error", typeof detail === "string" ? detail : "Une erreur est survenue.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(15,36,68,.55)", backdropFilter: "blur(4px)" }}
    >
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-navin-light flex items-center justify-center">
              <UserPlus size={18} className="text-navin-primary" />
            </div>
            <div>
              <p className="font-bold text-navin-dark text-sm">Ajouter une secrétaire</p>
              <p className="text-xs text-slate-400">Elle recevra ses accès par email automatiquement</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div className={`mx-6 mt-4 flex items-start gap-2 px-4 py-3 rounded-xl border text-sm ${toast.type === "success"
            ? "bg-green-50 border-green-200 text-green-800"
            : "bg-red-50 border-red-200 text-red-800"
            }`}>
            {toast.type === "success"
              ? <CheckCircle2 size={16} className="text-green-500 flex-shrink-0 mt-0.5" />
              : <XCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />}
            <p className="font-medium leading-relaxed">{toast.message}</p>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">

          {/* Nom & Prénom */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-navin">Nom</label>
              <div className="relative">
                <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Dupont"
                  value={form.nom}
                  onChange={(e) => { setForm(f => ({ ...f, nom: e.target.value })); setErrors(er => ({ ...er, nom: "" })); }}
                  className={`input-navin pl-8 ${errors.nom ? "border-red-400" : ""}`}
                />
              </div>
              {errors.nom && <p className="text-red-500 text-xs mt-1">{errors.nom}</p>}
            </div>
            <div>
              <label className="label-navin">Prénom</label>
              <div className="relative">
                <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Fatma"
                  value={form.prenom}
                  onChange={(e) => { setForm(f => ({ ...f, prenom: e.target.value })); setErrors(er => ({ ...er, prenom: "" })); }}
                  className={`input-navin pl-8 ${errors.prenom ? "border-red-400" : ""}`}
                />
              </div>
              {errors.prenom && <p className="text-red-500 text-xs mt-1">{errors.prenom}</p>}
            </div>
          </div>

          {/* Email */}
          <div>
            <label className="label-navin">Email professionnel</label>
            <div className="relative">
              <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                placeholder="secretaire@cabinet.com"
                value={form.email}
                onChange={(e) => { setForm(f => ({ ...f, email: e.target.value })); setErrors(er => ({ ...er, email: "" })); }}
                className={`input-navin pl-8 ${errors.email ? "border-red-400" : ""}`}
              />
            </div>
            {errors.email && (
              <div className="flex items-start gap-1.5 mt-1">
                <XCircle size={13} className="text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-red-500 text-xs leading-relaxed">{errors.email}</p>
              </div>
            )}
          </div>
          {/* Téléphone */}
          <div>
            <label className="label-navin">
              Téléphone
            </label>
            <div className="relative">
              <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="+216 XX XXX XXX"
                value={form.telephone}
                onChange={(e) => { setForm(f => ({ ...f, telephone: e.target.value })); setErrors(er => ({ ...er, telephone: "" })); }}
                className={`input-navin pl-8 ${errors.telephone ? "border-red-400" : ""}`}
              />
              {errors.telephone && <p className="text-red-500 text-xs mt-1">{errors.telephone}</p>}
            </div>
          </div>

          {/* Info banner */}
          <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-blue-50 border border-blue-100">
            <AlertCircle size={15} className="text-blue-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-700 leading-relaxed">
              Un <strong>mot de passe généré automatiquement</strong> sera envoyé à cette adresse email.
              La secrétaire pourra se connecter immédiatement et modifier son mot de passe depuis son profil.
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-navin-outline flex-1"
              disabled={loading}
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-navin flex-1 flex items-center justify-center gap-2"
            >
              {loading
                ? <><Loader2 size={15} className="animate-spin" /> Création...</>
                : <><UserPlus size={15} /> Ajouter la secrétaire</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}