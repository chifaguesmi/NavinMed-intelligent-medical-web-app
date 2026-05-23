"use client";

import { useState } from "react";
import { Loader2, Pill, Plus, Trash2, X } from "lucide-react";
import api from "@/lib/api";
import type { Ordonnance } from "@/types/patient";

type MedicationRow = {
  id: string;
  medicament: string;
  dosage: string;
  duree: string;
};

function makeRow(): MedicationRow {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    medicament: "",
    dosage: "",
    duree: "",
  };
}

export default function AddOrdonnancePanel({
  patientId,
  doctorId,
  onClose,
  onAdd,
}: {
  patientId: string;
  doctorId: string | null;
  onClose: () => void;
  onAdd: (ordonnance: Ordonnance) => void;
}) {
  const [rows, setRows] = useState<MedicationRow[]>([makeRow()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const updateRow = (
    rowId: string,
    field: keyof Omit<MedicationRow, "id">,
    value: string
  ) => {
    setRows((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              [field]: value,
            }
          : row
      )
    );
  };

  const addRow = () => {
    setRows((prev) => [...prev, makeRow()]);
  };

  const removeRow = (rowId: string) => {
    setRows((prev) => {
      if (prev.length === 1) return prev;
      return prev.filter((row) => row.id !== rowId);
    });
  };

  const handleSubmit = async () => {
    if (!doctorId) {
      setError("Impossible de trouver le médecin connecté.");
      return;
    }

    const validRows = rows.filter((row) => row.medicament.trim());

    if (validRows.length === 0) {
      setError("Ajoutez au moins un médicament.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await api.post(`/medecins/${doctorId}/ordonnances`, {
        patient_id: patientId,
        consultation_id: null,
        notes: null,
        lignes: validRows.map((row) => ({
          medicament: row.medicament.trim(),
          dosage: row.dosage.trim() || null,
          duree: row.duree ? Number(row.duree) : null,
        })),
      });

      onAdd(response.data);
      onClose();
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
          "Erreur lors de la création de l'ordonnance."
      );
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[620px] max-h-[85vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-navin-dark text-base">
              Nouvelle ordonnance
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Ajoutez un ou plusieurs médicaments dans la même ordonnance.
            </p>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          {rows.map((row, index) => (
            <div
              key={row.id}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-navin-dark flex items-center gap-2">
                  <Pill size={15} className="text-navin-primary" />
                  Médicament {index + 1}
                </p>

                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  disabled={rows.length === 1}
                  className="text-slate-400 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed"
                  title="Supprimer ce médicament"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="text-xs text-slate-400 font-medium">
                    Médicament
                  </label>
                  <input
                    value={row.medicament}
                    onChange={(event) =>
                      updateRow(row.id, "medicament", event.target.value)
                    }
                    placeholder="Ex: Paracétamol"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-navin-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 font-medium">
                      Dosage / Posologie
                    </label>
                    <input
                      value={row.dosage}
                      onChange={(event) =>
                        updateRow(row.id, "dosage", event.target.value)
                      }
                      placeholder="Ex: 1g, 3 fois/jour"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-navin-primary"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-slate-400 font-medium">
                      Durée en jours
                    </label>
                    <input
                      value={row.duree}
                      onChange={(event) =>
                        updateRow(row.id, "duree", event.target.value)
                      }
                      type="number"
                      min="0"
                      placeholder="Ex: 7"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-navin-primary"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addRow}
          className="mt-4 w-full rounded-xl border border-dashed border-navin-primary/40 text-navin-primary bg-navin-light/30 hover:bg-navin-light px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2"
        >
          <Plus size={15} />
          Ajouter un médicament
        </button>

        {error && (
          <p className="text-xs text-red-500 mt-3 flex items-center gap-1">
            <X size={11} /> {error}
          </p>
        )}

        <div className="flex gap-2 mt-5">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-slate-50"
          >
            Annuler
          </button>

          <button
            onClick={handleSubmit}
            disabled={saving}
            className="btn-navin flex-1 justify-center flex items-center gap-2 text-sm py-2.5 disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Création...
              </>
            ) : (
              <>
                <Pill size={14} />
                Créer l'ordonnance
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}