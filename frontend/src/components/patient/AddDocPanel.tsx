"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { FileText, Upload, X } from "lucide-react";
import documentService, { Document } from "@/services/documentService";
import { DOC_TYPES, type DocType } from "@/types/patient";

export default function AddDocPanel({
  patientId,
  onClose,
  onAdd,
}: {
  patientId: string;
  onClose: () => void;
  onAdd: (doc: Document) => void;
}) {
  const [pendingType, setPendingType] = useState<DocType>("Analyse");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setUploading(true);
    setError("");

    try {
      const result = await documentService.uploadDocument(
        patientId,
        file.name,
        pendingType,
        file
      );

      onAdd(result);
      onClose();
    } catch (err) {
      setError("Erreur lors de l'upload. Réessayez.");
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[380px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-navin-dark text-base">
            Ajouter un document
          </h3>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-xs text-slate-400 mb-3">
          Sélectionnez le type de document
        </p>

        <div className="space-y-2 mb-5">
          {DOC_TYPES.map((docType) => (
            <button
              key={docType}
              onClick={() => setPendingType(docType)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                pendingType === docType
                  ? "bg-navin-primary text-white border-navin-primary"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:border-navin-primary hover:text-navin-primary"
              }`}
            >
              <FileText size={14} /> {docType}
            </button>
          ))}
        </div>

        {error && (
          <p className="text-xs text-red-500 mb-3 flex items-center gap-1">
            <X size={11} /> {error}
          </p>
        )}

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="btn-navin w-full justify-center flex items-center gap-2 text-sm py-2.5 disabled:opacity-50"
        >
          {uploading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              OCR en cours...
            </>
          ) : (
            <>
              <Upload size={15} /> Choisir un fichier
            </>
          )}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept=".pdf,.jpg,.jpeg,.png,.txt"
          onChange={handleFileSelect}
        />

        <p className="text-xs text-slate-300 text-center mt-2">
          PDF, JPG, PNG, TXT acceptés — OCR automatique
        </p>
      </div>
    </div>
  );
}