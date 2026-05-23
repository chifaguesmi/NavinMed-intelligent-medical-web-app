"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import api from "@/lib/api";

// ─── Inner component (uses useSearchParams) ───────────────────────────────────
function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      return;
    }

    api.get(`/auth/verify-email?token=${token}`)
      .then(() => {
        setStatus("success");
        setTimeout(() => router.push("/sign-in"), 3000);
      })
      .catch(() => setStatus("error"));
  }, [token, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="bg-white rounded-2xl shadow-lg p-10 max-w-md w-full text-center">

        {status === "loading" && (
          <>
            <Loader2 className="w-12 h-12 animate-spin text-blue-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-700">Vérification en cours...</h2>
            <p className="text-slate-400 text-sm mt-2">Veuillez patienter quelques secondes.</p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="w-14 h-14 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-slate-800">Email vérifié !</h2>
            <p className="text-slate-500 mt-2">
              Votre compte est activé. Redirection vers la connexion dans 3 secondes...
            </p>
          </>
        )}

        {status === "error" && (
          <>
            <XCircle className="w-14 h-14 text-red-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-slate-800">Lien invalide</h2>
            <p className="text-slate-500 mt-2">
              Ce lien est invalide ou a déjà été utilisé.
            </p>
            <button
              onClick={() => router.push("/inscription")}
              className="mt-6 px-6 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition">
              Créer un nouveau compte
            </button>
          </>
        )}

      </div>
    </div>
  );
}

// ─── Page export with Suspense wrapper ───────────────────────────────────────
export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    }>
      <VerifyEmailInner />
    </Suspense>
  );
}