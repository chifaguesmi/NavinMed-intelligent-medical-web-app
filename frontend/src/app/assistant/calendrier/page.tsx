"use client";

import CalendrierRDV from "@/components/calendrier/CalendrierRDV";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import AssistantGuard from "@/components/guards/AssistantGuard";

export default function AssistanteAgendaPage() {
  return (
    <CalendrierRDV
      role="assistant"
      sidebar={<SidebarAssistante />}
      guard={AssistantGuard}
      demandesHref="/assistant/calendrier/demandes"
    />
  );
}