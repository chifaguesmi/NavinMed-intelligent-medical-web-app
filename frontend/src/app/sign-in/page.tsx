"use client";

import { Eye, EyeOff, Loader2, Ban } from "lucide-react";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth.service";

// ── Blocked account modal ─────────────────────────────────────────────────────
function BlockedAccountAlert({
  statut,
  onClose,
}: {
  statut: "SUSPENDU" | "REJETE" | "INCONNU";
  onClose: () => void;
}) {
  const isSuspended = statut === "SUSPENDU";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 border border-slate-100"
        style={{ animation: "fadeInUp 0.25s ease forwards" }}>
        <style>{`
          @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(12px); }
            to   { opacity: 1; transform: translateY(0); }
          }
        `}</style>

        <div className="flex flex-col items-center text-center gap-3">
          <div className={`w-14 h-14 rounded-full flex items-center justify-center ${isSuspended ? "bg-amber-50" : "bg-red-50"}`}>
            <Ban size={26} className={isSuspended ? "text-amber-500" : "text-red-500"} />
          </div>

          <div>
            <p className="font-bold text-slate-800 text-base">Accès refusé</p>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
              {isSuspended
                ? "Votre compte est en attente de validation par un administrateur. Vous serez notifié dès son approbation."
                : statut === "REJETE"
                ? "Votre compte a été rejeté. Veuillez contacter l'administrateur pour plus d'informations."
                : "Votre compte n'est pas autorisé à accéder à cette plateforme."}
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-full mt-1 px-4 py-2.5 rounded-xl text-sm font-semibold bg-navin-primary text-white hover:opacity-90 transition-opacity">
            Compris
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SignInPage() {
  const router = useRouter();

  const [email,        setEmail]        = useState<string>("");
  const [password,     setPassword]     = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading,      setLoading]      = useState<boolean>(false);
  const [error,        setError]        = useState<string>("");
  const [blockedStatut, setBlockedStatut] = useState<"SUSPENDU" | "REJETE" | "INCONNU" | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await authService.login(email, password);
      localStorage.setItem("auth_token", data.access_token);

      const role = data.role?.toUpperCase();

      // ── Admin ──────────────────────────────────────────────────────────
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

      // ── Docteur / Assistant ────────────────────────────────────────────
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

      const error   = err as { response?: { status?: number; data?: { detail?: string; statut?: string } } };
      const status  = error.response?.status;
      const detail  = error.response?.data?.detail;
      // The backend may return the account statut directly, e.g. { detail: "...", statut: "SUSPENDU" }
      const statut  = error.response?.data?.statut?.toUpperCase();

      if (!error.response) {
        setError("Impossible de joindre le serveur. Vérifiez que le backend est démarré.");
      } else if (status === 401) {
        setError("Email ou mot de passe incorrect.");
      } else if (status === 403) {
        // Show the dedicated blocked-account modal instead of an inline error
        if (statut === "SUSPENDU" || statut === "EN_ATTENTE") {
          setBlockedStatut("SUSPENDU");
        } else if (statut === "REJETE") {
          setBlockedStatut("REJETE");
        } else {
          // No statut from backend — infer from the detail message or show generic blocked modal
          const msg = (detail ?? "").toLowerCase();
          if (msg.includes("attente") || msg.includes("suspendu")) {
            setBlockedStatut("SUSPENDU");
          } else if (msg.includes("rejeté") || msg.includes("rejete")) {
            setBlockedStatut("REJETE");
          } else {
            setBlockedStatut("INCONNU");
          }
        }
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
    <>
      {/* ── Blocked account overlay ── */}
      {blockedStatut && (
        <BlockedAccountAlert
          statut={blockedStatut}
          onClose={() => setBlockedStatut(null)}
        />
      )}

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
    </>
  );
}