"use client";

import { Eye, EyeOff, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import api from "@/lib/api";

function ResetPasswordPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token"); // gets token from URL

  const [password,        setPassword]        = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword,    setShowPassword]    = useState(false);
  const [showConfirm,     setShowConfirm]     = useState(false);
  const [error,           setError]           = useState("");
  const [loading,         setLoading]         = useState(false);
  const [submitted,       setSubmitted]       = useState(false);

  // If no token in URL → redirect to forgot password
  useEffect(() => {
    if (!token) {
      router.push("/mot_de_passe_oublie");
    }
  }, [token]);

  const calculatePasswordStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    return score;
  };

  const passwordStrength = calculatePasswordStrength(password);

  const getPwdBarClass = (index: number) => {
    if (index >= passwordStrength) return "bar-empty";
    if (passwordStrength < 2) return "bar-weak";
    if (passwordStrength < 4) return "bar-fair";
    return "bar-good";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim())             { setError("Veuillez entrer un mot de passe."); return; }
    if (passwordStrength < 3)         { setError("Mot de passe pas assez sécurisé."); return; }
    if (password !== confirmPassword) { setError("Les mots de passe ne correspondent pas."); return; }

    setError("");
    setLoading(true);

    try {
      // Call backend with token from URL + new password
      await api.post("/auth/reset-password", {
        token,
        nouveau_mot_de_passe: password,
        confirmation: confirmPassword,
      });

      setSubmitted(true);
      setTimeout(() => router.push("/sign-in"), 3000);

    } catch (err: any) {
      const detail = err.response?.data?.detail;
      if (typeof detail === "string") {
        if (detail.includes("expired")) {
          setError("Ce lien a expiré. Veuillez faire une nouvelle demande.");
        } else if (detail.includes("invalid") || detail.includes("not found")) {
          setError("Lien invalide. Veuillez faire une nouvelle demande.");
        } else {
          setError(detail);
        }
      } else {
        setError("Une erreur est survenue. Veuillez réessayer.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">

        <div className="login-header">
          <h1 className="login-title">NavinMed</h1>
          <p className="login-subtitle">Nouveau mot de passe</p>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmit} className="login-form">
            <p className="text-sm text-slate-500 text-center mb-4">
              Choisissez un nouveau mot de passe sécurisé pour votre compte.
            </p>

            <div className="form-group password-group">
              <label className="form-label">Nouveau mot de passe</label>
              <div className="password-wrapper">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  className="form-input"
                />
                <span className="password-icon" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </span>
              </div>

              {password.length > 0 && (
                <div className="password-meter">
                  <div className="bars-container">
                    {[...Array(4)].map((_, i) => (
                      <div key={i} className={cn("pwd-bar", getPwdBarClass(i))} />
                    ))}
                  </div>
                  <div className="rules-grid">
                    <div className={cn("pwd-rule", password.length >= 8 && "pwd-rule-valid")}>
                      {password.length >= 8 ? <CheckCircle2 className="icon-sm" /> : <XCircle className="icon-sm" />} 8+ caractères
                    </div>
                    <div className={cn("pwd-rule", /[A-Z]/.test(password) && "pwd-rule-valid")}>
                      {/[A-Z]/.test(password) ? <CheckCircle2 className="icon-sm" /> : <XCircle className="icon-sm" />} 1 majuscule
                    </div>
                    <div className={cn("pwd-rule", /[0-9]/.test(password) && "pwd-rule-valid")}>
                      {/[0-9]/.test(password) ? <CheckCircle2 className="icon-sm" /> : <XCircle className="icon-sm" />} 1 chiffre
                    </div>
                    <div className={cn("pwd-rule", /[^A-Za-z0-9]/.test(password) && "pwd-rule-valid")}>
                      {/[^A-Za-z0-9]/.test(password) ? <CheckCircle2 className="icon-sm" /> : <XCircle className="icon-sm" />} 1 caractère spécial
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="form-group password-group">
              <label className="form-label">Confirmer le mot de passe</label>
              <div className="password-wrapper">
                <input
                  type={showConfirm ? "text" : "password"}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setError(""); }}
                  className={`form-input ${
                    confirmPassword && password !== confirmPassword ? "border-red-400" : ""
                  } ${
                    confirmPassword && password === confirmPassword ? "border-green-400" : ""
                  }`}
                />
                <span className="password-icon" onClick={() => setShowConfirm(!showConfirm)}>
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </span>
              </div>
              {confirmPassword && (
                <p className={`text-xs mt-1 flex items-center gap-1 ${
                  password === confirmPassword ? "text-green-500" : "text-red-500"
                }`}>
                  {password === confirmPassword
                    ? <><CheckCircle2 size={12} /> Les mots de passe correspondent</>
                    : <><XCircle size={12} /> Les mots de passe ne correspondent pas</>}
                </p>
              )}
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 text-xs px-4 py-3 rounded-xl">
                {error}
                {error.includes("expiré") || error.includes("invalide") ? (
                  <Link href="/mot_de_passe_oublie"
                    className="block mt-1 text-navin-primary font-medium hover:underline">
                    Faire une nouvelle demande →
                  </Link>
                ) : null}
              </div>
            )}

            <button type="submit" disabled={loading || (password.length > 0 && passwordStrength < 3)}
              className="btn-primary flex items-center justify-center gap-2">
              {loading
                ? <><Loader2 size={16} className="animate-spin" /> Réinitialisation...</>
                : "Réinitialiser le mot de passe"}
            </button>

            <div className="login-footer mt-2">
              <p><Link href="/sign-in">← Retour à la connexion</Link></p>
            </div>
          </form>

        ) : (
          <div className="login-form text-center">
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center">
                <CheckCircle2 size={32} className="text-green-500" />
              </div>
            </div>
            <h2 className="font-bold text-navin-dark text-lg mb-2">Mot de passe mis à jour !</h2>
            <p className="text-sm text-slate-500 mb-2">
              Votre mot de passe a été réinitialisé avec succès.
            </p>
            <p className="text-xs text-slate-400">
              Redirection vers la page de connexion...
            </p>
          </div>
        )}

      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="login-container"><div className="login-card" /></div>}>
      <ResetPasswordPageInner />
    </Suspense>
  );
}