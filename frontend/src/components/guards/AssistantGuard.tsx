"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth.service";
import { assistantService } from "@/services/assistant.service";

export default function AssistantGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    const check = async () => {
      try {
        const user = authService.getCurrentUser();
        if (!user || user.role?.toUpperCase() !== "ASSISTANT") {
          router.replace("/sign-in");
          return;
        }

        const profil = await assistantService.getProfil(user.user_id);
        
        if (profil.statut !== "ACTIF") {
          // Redirige vers page d'attente
          router.replace("/assistant/en-attente");
          return;
        }

        setAuthorized(true);
      } catch {
        router.replace("/sign-in");
      }
    };
    check();
  }, [router]);

  if (!authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-slate-400 text-sm animate-pulse">Vérification...</div>
      </div>
    );
  }

  return <>{children}</>;
}