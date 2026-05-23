"use client";

import { ExternalLink, FileText, Plus, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/dateUtils";
import type { PatientDocument } from "@/types/patient";
import { DOC_COLORS } from "@/types/patient";

export default function DocumentsSection({
  documents,
  onAddClick,
  onDelete,
}: {
  documents: PatientDocument[];
  onAddClick: () => void;
  onDelete: (docId: string) => void;
}) {
  return (
    <div className="card-navin">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <div className="w-1 h-5 rounded-full bg-navin-primary" />
          <h3 className="text-base font-semibold text-navin-dark">
            Documents médicaux
            <span className="ml-2 text-sm text-slate-400 font-normal">
              ({documents.length})
            </span>
          </h3>
        </div>

        <button
          onClick={onAddClick}
          className="flex items-center gap-1.5 text-xs font-semibold text-navin-primary hover:underline"
        >
          <Plus size={13} /> Ajouter
        </button>
      </div>

      {documents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-slate-300">
          <FileText size={28} className="mb-2" />
          <p className="text-sm text-slate-400">
            Aucun document pour ce patient
          </p>

          <button
            onClick={onAddClick}
            className="mt-3 text-xs text-navin-primary hover:underline font-medium"
          >
            + Ajouter un document
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {documents.map((doc) => {
            const fileUrl =
              (doc as any).fichier_url ||
              (doc as any).file_url ||
              (doc as any).url;

            const colorClass = DOC_COLORS[doc.type] || DOC_COLORS.Autre;

            return (
              <div
                key={doc.id}
                className={`flex items-start gap-3 p-4 rounded-xl border transition-colors hover:shadow-sm ${colorClass}`}
              >
                <div className="w-9 h-9 rounded-lg bg-white/70 shadow-sm flex items-center justify-center flex-shrink-0 border border-white/50">
                  <FileText size={15} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate">{doc.nom}</p>

                  <p className="text-xs opacity-70 mt-0.5">{doc.type}</p>

                  {doc.date_ajout && (
                    <p className="text-xs opacity-60 mt-0.5">
                      {formatDate(doc.date_ajout)}
                    </p>
                  )}

                  {doc.contenu && doc.contenu !== `[Fichier : ${doc.nom}]` && (
                    <p className="text-xs mt-2 opacity-80 line-clamp-2 leading-relaxed bg-white/40 rounded-lg p-2">
                      {doc.contenu.slice(0, 120)}
                      {doc.contenu.length > 120 ? "..." : ""}
                    </p>
                  )}

                  {fileUrl && (
                    <a
                      href={fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 mt-2 text-xs font-semibold underline"
                    >
                      <ExternalLink size={11} />
                      Ouvrir
                    </a>
                  )}
                </div>

                <button
                  onClick={() => onDelete(doc.id)}
                  className="flex-shrink-0 opacity-50 hover:opacity-100 hover:text-red-500 transition-all"
                  title="Supprimer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}