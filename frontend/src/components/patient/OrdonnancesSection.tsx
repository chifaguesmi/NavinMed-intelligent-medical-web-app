"use client";

import { Download, Pill, Plus, Trash2 } from "lucide-react";
import type { Ordonnance, OrdonnanceLigne } from "@/types/patient";
import { formatDate } from "@/lib/dateUtils";

function getOrdonnanceLines(ordonnance: Ordonnance): OrdonnanceLigne[] {
  if (ordonnance.lignes && ordonnance.lignes.length > 0) {
    return ordonnance.lignes;
  }

  if (ordonnance.medicament) {
    return [
      {
        id: `${ordonnance.id}-legacy`,
        medicament: ordonnance.medicament,
        dosage: ordonnance.dosage,
        duree: ordonnance.duree,
      },
    ];
  }

  return [];
}

export default function OrdonnancesSection({
  ordonnances,
  onAddClick,
  onDelete,
  onDownloadPdf,
}: {
  ordonnances: Ordonnance[];
  onAddClick: () => void;
  onDelete: (ordonnanceId: string) => void;
  onDownloadPdf: (ordonnance: Ordonnance) => void;
}) {
  return (
    <div className="card-navin mb-6">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <div className="w-1 h-5 rounded-full bg-navin-primary" />
          <h3 className="text-base font-semibold text-navin-dark">
            Ordonnances
            <span className="ml-2 text-sm text-slate-400 font-normal">
              ({ordonnances.length})
            </span>
          </h3>
        </div>

        <button
          onClick={onAddClick}
          className="flex items-center gap-1.5 text-xs font-semibold text-navin-primary hover:underline"
        >
          <Plus size={13} /> Nouvelle ordonnance
        </button>
      </div>

      {ordonnances.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-slate-300">
          <Pill size={28} className="mb-2" />
          <p className="text-sm text-slate-400">
            Aucune ordonnance pour ce patient
          </p>

          <button
            onClick={onAddClick}
            className="mt-3 text-xs text-navin-primary hover:underline font-medium"
          >
            + Créer une ordonnance
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {ordonnances.map((ordonnance, index) => {
            const lignes = getOrdonnanceLines(ordonnance);

            return (
              <div
                key={ordonnance.id}
                className="rounded-2xl border border-green-200 bg-green-50 text-green-900 p-4 hover:shadow-sm transition-all"
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/80 shadow-sm flex items-center justify-center border border-white/60">
                      <Pill size={17} className="text-green-700" />
                    </div>

                    <div>
                      <p className="text-sm font-bold text-green-900">
                        Ordonnance {index + 1}
                      </p>

                      <p className="text-xs text-green-700/70 mt-0.5">
                        {ordonnance.date_creation
                          ? formatDate(ordonnance.date_creation)
                          : "Date non renseignée"}{" "}
                        · {lignes.length} médicament
                        {lignes.length > 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => onDownloadPdf(ordonnance)}
                      className="w-8 h-8 rounded-lg bg-white/80 hover:bg-white flex items-center justify-center text-green-700 hover:text-navin-primary transition-all"
                      title="Télécharger PDF"
                    >
                      <Download size={14} />
                    </button>

                    <button
                      onClick={() => onDelete(ordonnance.id)}
                      className="w-8 h-8 rounded-lg bg-white/80 hover:bg-white flex items-center justify-center text-green-700/60 hover:text-red-500 transition-all"
                      title="Supprimer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="bg-white/70 rounded-xl border border-white/70 overflow-hidden">
                  <div className="grid grid-cols-12 px-4 py-2 text-[11px] font-bold uppercase tracking-wide text-green-700/70 border-b border-green-100">
                    <div className="col-span-5">Médicament</div>
                    <div className="col-span-5">Dosage / Posologie</div>
                    <div className="col-span-2 text-right">Durée</div>
                  </div>

                  {lignes.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-400">
                      Aucun médicament dans cette ordonnance.
                    </div>
                  ) : (
                    lignes.map((ligne, lineIndex) => (
                      <div
                        key={ligne.id || `${ordonnance.id}-${lineIndex}`}
                        className="grid grid-cols-12 gap-2 px-4 py-3 text-xs border-b last:border-b-0 border-green-50"
                      >
                        <div className="col-span-5 font-semibold truncate">
                          {ligne.medicament || "Non renseigné"}
                        </div>

                        <div className="col-span-5 text-green-800/80 truncate">
                          {ligne.dosage || "Non renseigné"}
                        </div>

                        <div className="col-span-2 text-right text-green-800/80">
                          {ligne.duree
                            ? `${ligne.duree} j`
                            : "—"}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {ordonnance.notes && (
                  <p className="mt-3 text-xs text-green-800/70 bg-white/50 rounded-xl px-3 py-2">
                    {ordonnance.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}