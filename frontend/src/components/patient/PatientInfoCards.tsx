"use client";

import {
  Activity,
  AlertTriangle,
  Calendar,
  Droplet,
  Mail,
  MapPin,
  Phone,
  Pill,
  User,
} from "lucide-react";
import { formatDate } from "@/lib/dateUtils";
import type { PatientDetail } from "@/types/patient";
import { EmptyValue, pickFirst } from "@/utils/patient";

export default function PatientInfoCards({
  patient,
  ordonnancesCount,
}: {
  patient: PatientDetail;
  ordonnancesCount: number;
}) {
  const phone = pickFirst(
    patient.telephone,
    patient.phone,
    patient.tel,
    patient.numero_telephone
  );

  const address = pickFirst(patient.adresse, patient.address);

  const antecedents = pickFirst(
    patient.antecedents_medicaux,
    patient.antecedents,
    patient.antecedentsMedicaux
  );

  const traitementsActuels = pickFirst(patient.traitements_actuels);

  const display = (
    value?: string | number | null,
    fallback = "Non renseigné"
  ) => {
    if (!value || `${value}`.trim() === "") {
      return <EmptyValue text={fallback} />;
    }

    return `${value}`;
  };

  return (
    <>
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          {
            icon: Calendar,
            label: "Date de naissance",
            value: patient.date_naissance
              ? formatDate(patient.date_naissance)
              : "Non renseignée",
            color: "text-navin-primary",
            bg: "bg-navin-light",
          },
          {
            icon: Droplet,
            label: "Groupe sanguin",
            value: patient.groupe_sanguin || "Non renseigné",
            color: "text-red-500",
            bg: "bg-red-50",
          },
          {
            icon: User,
            label: "Sexe",
            value: patient.sexe || "Non renseigné",
            color: "text-blue-500",
            bg: "bg-blue-50",
          },
        ].map((stat) => (
          <div key={stat.label} className="card-navin flex items-center gap-4">
            <div
              className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center flex-shrink-0`}
            >
              <stat.icon size={18} className={stat.color} />
            </div>

            <div className="min-w-0">
              <p className="text-xs text-slate-400 uppercase tracking-wide font-medium">
                {stat.label}
              </p>
              <p className="text-sm font-semibold text-navin-dark mt-0.5 truncate">
                {stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="card-navin">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-1 h-5 rounded-full bg-navin-primary" />
            <h3 className="text-base font-semibold text-navin-dark">
              Informations de contact
            </h3>
          </div>

          <div className="space-y-3">
            {[
  { icon: Mail, label: "Email", value: display(patient.email) },
  { icon: Phone, label: "Téléphone", value: display(phone) },
  { icon: MapPin, label: "Adresse", value: display(address) },
].map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-navin-light/50 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-white shadow-sm flex items-center justify-center flex-shrink-0 border border-slate-100">
                  <item.icon size={15} className="text-navin-primary" />
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-slate-400 font-medium">
                    {item.label}
                  </p>
                  <p className="text-sm text-navin-dark font-medium truncate">
                    {item.value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-navin">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-1 h-5 rounded-full bg-navin-primary" />
            <h3 className="text-base font-semibold text-navin-dark">
              Informations médicales
            </h3>
          </div>

          <div className="space-y-3">
            {[
  {
    icon: Activity,
    label: "Antécédents médicaux",
    value: display(antecedents, "À déterminer"),
  },
  {
    icon: Droplet,
    label: "Groupe sanguin",
    value: display(patient.groupe_sanguin),
  },
  {
    icon: Pill,
    label: "Traitements actuels",
    value:
      traitementsActuels ||
      (ordonnancesCount > 0
        ? `${ordonnancesCount} ordonnance(s) enregistrée(s)`
        : undefined),
  },
].map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-navin-light/50 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-white shadow-sm flex items-center justify-center flex-shrink-0 border border-slate-100">
                  <item.icon size={15} className="text-navin-primary" />
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-slate-400 font-medium">
                    {item.label}
                  </p>
                  <p className="text-sm text-navin-dark font-medium truncate">
                    {item.value || <EmptyValue />}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}