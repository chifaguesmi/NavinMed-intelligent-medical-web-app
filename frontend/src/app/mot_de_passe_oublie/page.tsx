"use client";

import { Mail, CheckCircle2, ArrowLeft, Loader2 } from "lucide-react";
import React, { useState } from "react";
import Link from "next/link";
import api from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email,     setEmail]     = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error,     setError]     = useState("");
  const [loading,   setLoading]   = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { setError("Veuillez entrer votre adresse email."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Adresse email invalide."); return; }
    
    setError("");
    setLoading(true);

    try {
      // Call backend — sends real reset email
      await api.post("/auth/forgot-password", { email });
      setSubmitted(true);
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      // Don't reveal if email exists or not — security best practice
      // Always show success even if email not found
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">

        <div className="login-header">
          <h1 className="login-title">NavinMed</h1>
          <p className="login-subtitle">Réinitialisation du mot de passe</p>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmit} className="login-form">
            <p className="text-sm text-slate-500 text-center mb-4">
              Entrez votre adresse email professionnelle. Nous vous enverrons un lien pour réinitialiser votre mot de passe.
            </p>

            <div className="form-group">
              <label htmlFor="email" className="form-label">Email professionnel</label>
              <input
                id="email"
                type="email"
                placeholder="nom@hopital.fr"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(""); }}
                className={`form-input ${error ? "border-red-400" : ""}`}
              />
              {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
            </div>

            <button type="submit" disabled={loading} className="btn-primary flex items-center justify-center gap-2">
              {loading
                ? <><Loader2 size={16} className="animate-spin" /> Envoi en cours...</>
                : "Envoyer le lien de réinitialisation"}
            </button>

            <div className="login-footer mt-2">
              <p>
                <Link href="/sign-in" className="flex items-center justify-center gap-1">
                  <ArrowLeft size={14} /> Retour à la connexion
                </Link>
              </p>
            </div>
          </form>

        ) : (
          <div className="login-form text-center">
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center">
                <CheckCircle2 size={32} className="text-green-500" />
              </div>
            </div>
            <h2 className="font-bold text-navin-dark text-lg mb-2">Email envoyé !</h2>
            <p className="text-sm text-slate-500 mb-6">
              Si un compte existe avec <span className="font-semibold text-navin-dark">{email}</span>,
              vous recevrez un lien de réinitialisation dans quelques minutes.
            </p>
            <p className="text-xs text-slate-400 mb-6">
              Vous n'avez pas reçu l'email ? Vérifiez vos spams ou{" "}
              <button onClick={() => setSubmitted(false)}
                className="text-navin-primary font-medium hover:underline">
                réessayez
              </button>.
            </p>
            <Link href="/sign-in" className="btn-primary block text-center">
              Retour à la connexion
            </Link>
          </div>
        )}

      </div>
    </div>
  );
}