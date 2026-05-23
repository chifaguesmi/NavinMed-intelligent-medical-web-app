"use client";

import { useRouter } from "next/navigation";
import { authService } from "@/services/auth.service";
import { Clock } from "lucide-react";

export default function EnAttentePage() {
  const router = useRouter();

  const handleLogout = () => {
    authService.logout();
    window.location.href = "/sign-in";
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-10 max-w-md text-center">
        <div className="w-16 h-16 rounded-2xl bg-orange-50 flex items-center justify-center mx-auto mb-4">
          <Clock size={28} className="text-orange-400" />
        </div>
        <h1 className="text-xl font-bold text-navin-dark mb-2">Demande en attente</h1>
        <p className="text-slate-500 text-sm mb-6">
          Votre demande d'accès est en cours de traitement par le médecin. 
          Vous serez notifié(e) dès qu'elle sera acceptée.
        </p>
        <button onClick={handleLogout}
          className="btn-primary w-full">
          Se déconnecter
        </button>
      </div>
    </div>
  );
}