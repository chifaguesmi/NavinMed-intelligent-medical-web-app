"use client";

import { Eye, EyeOff, Loader2 } from "lucide-react";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth.service";

export default function SignInPage() {
  const router = useRouter();

  const [email,        setEmail]        = useState<string>("");
  const [password,     setPassword]     = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading,      setLoading]      = useState<boolean>(false);
  const [error,        setError]        = useState<string>("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await authService.login(email, password);
      localStorage.setItem("auth_token", data.access_token);

      const role = data.role?.toUpperCase();

      // ── Admin → pas besoin de getMe ────────────────────────────────────
      if (role === "ADMIN") {
        localStorage.setItem("user", JSON.stringify({
          role:   "ADMIN",
          email:  email,
          nom:    "Admin",
          prenom: "NavinMed",
        }));
        document.cookie = "user_role=ADMIN; path=/; SameSite=Lax";
        router.push("/admin/demandes");
        return;
      }

      // ── Docteur / Assistant → getMe ────────────────────────────────────
      const user = await authService.getMe();
      user.avatar_url = user.photo_url ?? user.avatar_url ?? null;
      localStorage.setItem("user", JSON.stringify(user));
      if (user?.role) {
        document.cookie = `user_role=${String(user.role).toUpperCase()}; path=/; SameSite=Lax`;
      }

      if (role === "DOCTEUR") {
        router.push("/medecin/tableau-de-bord");
      } else if (role === "ASSISTANT") {
        router.push("/assistant/dashboard");
      } else {
        router.push("/medecin/tableau-de-bord");
      }

    } catch (err: unknown) {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user");

      const error = err as { response?: { status?: number; data?: { detail?: string } } };
      const status  = error.response?.status;
      const message = error.response?.data?.detail;

      if (!error.response) {
        setError("Impossible de joindre le serveur. Vérifiez que le backend est démarré.");
      } else if (status === 401) {
        setError("Email ou mot de passe incorrect.");
      } else if (status === 403) {
        setError(message || "Accès refusé. Votre compte est peut-être en attente de vérification.");
      } else if (status === 429) {
        setError("Trop de tentatives. Veuillez réessayer dans une minute.");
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
          <p className="login-subtitle">Espace Professionnel</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="email" className="form-label">Email</label>
            <input
              id="email"
              type="email"
              placeholder="Entrer votre email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(""); }}
              required
              className="form-input"
            />
          </div>

          <div className="form-group password-group">
            <label htmlFor="password" className="form-label">Mot de passe</label>
            <div className="password-wrapper">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(""); }}
                required
                className="form-input"
              />
              <span className="password-icon" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </span>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <div className="forgot-link">
            <Link href="/mot_de_passe_oublie">Mot de passe oublié ?</Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary flex items-center justify-center gap-2"
          >
            {loading
              ? <><Loader2 size={16} className="animate-spin" /> Connexion...</>
              : "Se connecter"}
          </button>
        </form>

        <div className="login-footer">
          <p>
            Vous n&apos;avez pas de compte ?{" "}
            <Link href="/inscription">S&apos;inscrire</Link>
          </p>
          <p>
            <Link href="/">Retour à l&apos;accueil</Link>
          </p>
        </div>
      </div>
    </div>
  );
}