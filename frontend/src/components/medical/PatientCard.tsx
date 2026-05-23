import { Share2, CalendarDays } from "lucide-react";

export type Patient = {
  id: string;
  name: string;
  age: number;
  diagnostic: string;
  lastVisit: string;
  followUpStatus: string;
  followUpTone?: "success" | "danger" | "neutral";
};

export default function PatientCard({ patient }: { patient: Patient }) {
  const tone =
    patient.followUpTone === "success"
      ? "bg-emerald-500"
      : patient.followUpTone === "danger"
      ? "bg-rose-500"
      : "bg-slate-500";

  return (
    <div className="card-navin p-0">
      <div className="p-6">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1fr_1fr_auto]">
          <div>
            <div className="text-xs text-slate-500">Nom du Patient</div>
            <div className="mt-1 font-semibold">{patient.name}</div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Âge / Diagnostic</div>
            <div className="mt-1 font-semibold">
              {patient.age} ans - {patient.diagnostic}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Dernière Visite</div>
            <div className="mt-1 font-semibold">{patient.lastVisit}</div>
          </div>

          <div className="flex lg:justify-end">
            <span
              className={`inline-flex items-center rounded-full px-4 py-2 text-xs font-semibold text-white ${tone}`}
            >
              {patient.followUpStatus}
            </span>
          </div>
        </div>

        <div className="mt-5">
          <div className="text-sm font-semibold">
            Documents du patient
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            <button className="rounded-lg bg-slate-100 px-4 py-3 text-sm font-medium hover:bg-slate-200">
              Rapport de consultation
            </button>
            <button className="rounded-lg bg-slate-100 px-4 py-3 text-sm font-medium hover:bg-slate-200">
              Résumé ordonnance
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <button className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium hover:bg-slate-50">
            Partager avec un collègue
            <Share2 size={16} />
          </button>

          <button className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium hover:bg-slate-50">
            Notes
            <CalendarDays size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
