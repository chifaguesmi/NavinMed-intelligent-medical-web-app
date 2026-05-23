"use client";

import { useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import ConsultationForm from "@/components/medical/ConsultationForm";

export default function NouvelleConsultationPage() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />

      <main className="ml-60 flex-1 p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-navin-dark">Nouvelle consultation</h1>
          </div>
          <NotificationPanel />
        </div>

        <ConsultationForm />
      </main>

      <MessagesPanel />
    </div>
  );
}