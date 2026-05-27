"use client";

import DemandesRDV from "@/components/calendrier/DemandesRDV";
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