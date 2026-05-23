"use client";

import CalendrierRDV from "@/components/calendrier/CalendrierRDV";
import Sidebar from "@/components/layout/Sidebar";
import DocteurGuard from "@/components/guards/DocteurGuard";

export default function MedecinCalendrierPage() {
  return (
    <CalendrierRDV
      role="medecin"
      sidebar={<Sidebar />}
      guard={DocteurGuard}              
      demandesHref="/medecin/calendrier/demandes"
    />
  );
}