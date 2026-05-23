"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, Clock, Mail, LogOut, RefreshCw } from "lucide-react";
import { authService } from "@/services/auth.service";

// ─── Page de garde compte suspendu ────────────────────────────────────────────
function CompteSuspendu({ email, onLogout }: { email: string; onLogout: () => void }) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden">
          <div className="h-2 bg-gradient-to-r from-orange-400 to-red-400" />
          <div className="p-8">
            <div className="flex justify-center mb-6">
              <div className="w-20 h-20 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center">
                <ShieldAlert size={36} className="text-orange-500" />
              </div>
            </div>
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold text-navin-dark mb-2">
                Compte en cours de vérification
              </h1>
              <p className="text-slate-400 text-sm leading-relaxed">
                Votre compte est en attente de validation par l&apos;administration NavinMed.
                Vous serez notifié dès l&apos;activation.
              </p>
            </div>
            <div className="space-y-3 mb-8">
              {[
                {
                  icon: <Clock size={16} className="text-orange-500" />,
                  bg: "bg-orange-50 border-orange-100",
                  title: "Vérification en cours",
                  desc: "Nos équipes examinent vos informations professionnelles.",
                },
                {
                  icon: <Mail size={16} className="text-navin-primary" />,
                  bg: "bg-navin-light border-blue-100",
                  title: "Notification par email",
                  desc: email
                    ? `Un email de confirmation sera envoyé à ${email}.`
                    : "Un email de confirmation vous sera envoyé.",
                },
              ].map((step, i) => (
                <div key={i} className={`flex items-start gap-3 px-4 py-3.5 rounded-xl border ${step.bg}`}>
                  <div className="mt-0.5 flex-shrink-0">{step.icon}</div>
                  <div>
                    <p className="text-sm font-semibold text-slate-700">{step.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => window.location.reload()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-navin-primary text-white text-sm font-semibold hover:bg-navin-dark transition-colors"
              >
                <RefreshCw size={15} /> Vérifier l&apos;état du compte
              </button>
              <button
                onClick={onLogout}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 text-slate-500 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                <LogOut size={15} /> Se déconnecter
              </button>
            </div>
          </div>
          <div className="px-8 py-4 bg-slate-50 border-t border-slate-100">
            <p className="text-xs text-slate-400 text-center">
              Un problème ?{" "}
              <a href="mailto:support@navinmed.com" className="text-navin-primary hover:underline font-medium">
                Contactez le support NavinMed
              </a>
            </p>
          </div>
        </div>
        <p className="text-center text-xs text-slate-300 mt-6 font-semibold tracking-widest uppercase">NavinMed</p>
      </div>
    </div>
  );
}

// ─── Guard ────────────────────────────────────────────────────────────────────
type State = "checking" | "authorized" | "suspended" | "unauthorized";

export default function DocteurGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<State>("checking");
  const [email, setEmail] = useState("");

  useEffect(() => {
    const user = authService.getCurrentUser();

    if (!user) {
      router.replace("/sign-in");
      return;
    }

    if (user.role?.toUpperCase() !== "DOCTEUR") {
      if (user.role?.toUpperCase() === "ASSISTANT") {
        router.replace("/assistant/dashboard");
      } else {
        router.replace("/sign-in");
      }
      return;
    }

    if (user.statut?.toUpperCase() === "SUSPENDU") {
      setEmail(user.email || "");
      setState("suspended");
      return;
    }

    setState("authorized");
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user");
    router.replace("/sign-in");
  };

  if (state === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-slate-400 text-sm animate-pulse">Vérification...</div>
      </div>
    );
  }

  if (state === "suspended") {
    return <CompteSuspendu email={email} onLogout={handleLogout} />;
  }

  return <>{children}</>;
}