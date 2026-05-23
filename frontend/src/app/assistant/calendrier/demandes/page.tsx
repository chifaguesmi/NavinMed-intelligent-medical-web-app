"use client";

import DemandesRDV from "@/components/demandes/DemandesRDV";
import SidebarAssistante from "@/components/layout/SidebarAssistante";

export default function AssistantDemandesPage() {
  return (
    <DemandesRDV
      role="assistant"
      sidebar={<SidebarAssistante />}
      backHref="/assistant/calendrier"
    />
  );
}