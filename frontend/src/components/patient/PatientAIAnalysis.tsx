"use client";

import { Brain, Loader2 } from "lucide-react";

export default function PatientAIAnalysis({
  aiLoading,
  aiError,
  aiSummary,
  onAnalyze,
}: {
  aiLoading: boolean;
  aiError: string | null;
  aiSummary: string | null;
  onAnalyze: () => void;
}) {
  return (
    <div className="card-navin mb-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-1 h-5 rounded-full bg-navin-primary" />
          <h3 className="text-base font-semibold text-navin-dark">
            Analyse IA du dossier
          </h3>
        </div>

        <button
          onClick={onAnalyze}
          disabled={aiLoading}
          className="flex items-center gap-1.5 text-xs font-semibold text-navin-primary hover:underline disabled:opacity-50"
        >
          {aiLoading ? (
            <>
              <Loader2 size={13} className="animate-spin" />
              Analyse...
            </>
          ) : (
            <>
              <Brain size={13} />
              Analyser avec IA
            </>
          )}
        </button>
      </div>

      {aiError && (
        <p className="mt-4 text-xs text-red-500 bg-red-50 border border-red-100 rounded-xl p-3">
          {aiError}
        </p>
      )}

      {aiSummary ? (
        <div className="mt-4 bg-navin-light/40 border border-navin-primary/10 rounded-xl p-4">
          <p className="text-sm text-navin-dark whitespace-pre-wrap leading-relaxed">
            {aiSummary}
          </p>
        </div>
      ) : (
        <p className="text-xs text-slate-400 mt-3">
          L’IA peut résumer les documents OCR du patient et signaler les
          éléments importants. Cette analyse doit toujours être validée par le
          médecin.
        </p>
      )}
    </div>
  );
}