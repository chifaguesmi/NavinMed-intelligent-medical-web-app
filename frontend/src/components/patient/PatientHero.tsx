"use client";

import { Calendar, Droplet, FileText, Pill, Stethoscope, User } from "lucide-react";
import type { PatientDetail } from "@/types/patient";

export default function PatientHero({
  patient,
  age,
  documentsCount,
  ordonnancesCount,
  onNewConsultation,
}: {
  patient: PatientDetail;
  age: number | null;
  documentsCount: number;
  ordonnancesCount: number;
  onNewConsultation: () => void;
}) {
  const initials =
    `${patient.prenom?.[0] ?? ""}${patient.nom?.[0] ?? ""}`.toUpperCase();

  return (
    <div className="rounded-2xl bg-gradient-to-r from-navin-dark to-navin-primary p-8 mb-6 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white/5 -translate-y-1/2 translate-x-1/4" />
      <div className="absolute bottom-0 left-1/3 w-40 h-40 rounded-full bg-white/5 translate-y-1/2" />

      <div className="relative flex items-center gap-6">
        <div className="w-24 h-24 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center border-2 border-white/30 flex-shrink-0">
          <span className="text-3xl font-bold text-white">{initials}</span>
        </div>

        <div className="flex-1">
          <p className="text-white/60 text-sm font-medium uppercase tracking-widest mb-1">
            Patient
          </p>

          <h1 className="text-3xl font-bold text-white mb-1">
            {patient.prenom} {patient.nom}
          </h1>

          <div className="flex items-center gap-6 mt-3 flex-wrap">
            {age && (
              <div className="flex items-center gap-2 text-white/70 text-sm">
                <Calendar size={14} />
                <span>{age} ans</span>
              </div>
            )}

            {patient.sexe && (
              <div className="flex items-center gap-2 text-white/70 text-sm">
                <User size={14} />
                <span className="capitalize">{patient.sexe}</span>
              </div>
            )}

            {patient.groupe_sanguin && (
              <div className="flex items-center gap-2 text-white/70 text-sm">
                <Droplet size={14} />
                <span>{patient.groupe_sanguin}</span>
              </div>
            )}

            <div className="flex items-center gap-2 text-white/70 text-sm">
              <FileText size={14} />
              <span>
                {documentsCount} document{documentsCount !== 1 ? "s" : ""}
              </span>
            </div>

            <div className="flex items-center gap-2 text-white/70 text-sm">
              <Pill size={14} />
              <span>
                {ordonnancesCount} ordonnance
                {ordonnancesCount !== 1 ? "s" : ""}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={onNewConsultation}
          className="flex items-center gap-2 bg-white text-navin-dark px-4 py-2.5 rounded-xl font-semibold text-sm hover:bg-white/90 transition-colors flex-shrink-0"
        >
          <Stethoscope size={14} /> Nouvelle consultation
        </button>
      </div>
    </div>
  );
}