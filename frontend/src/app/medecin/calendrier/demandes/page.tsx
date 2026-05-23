"use client";

import DemandesRDV from "@/components/demandes/DemandesRDV";
import Sidebar from "@/components/layout/Sidebar";
import DocteurGuard from "@/components/guards/DocteurGuard";

export default function MedecinDemandesPage() {
  return (
    <DemandesRDV
      role="medecin"
      sidebar={<Sidebar />}
      guard={DocteurGuard}
      backHref="/medecin/calendrier"
    />
  );
}