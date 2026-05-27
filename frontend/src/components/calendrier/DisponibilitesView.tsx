"use client";

import { useState } from "react";
import { Clock, Plus, Save, XCircle, Trash2 } from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────────
export type Disponibilite = {
  id?: string;
  jour_semaine: number;
  heure_debut: string;
  heure_fin: string;
  duree_consultation: number;
  actif?: boolean;
};

// ── Constants ──────────────────────────────────────────────────────────────────
const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

// ── Helpers ────────────────────────────────────────────────────────────────────
export function computeSlots(heureDebut: string, heureFin: string, duree: number): string[] {
  if (!heureDebut || !heureFin || heureDebut >= heureFin) return [];
  const slots: string[] = [];
  const [sh, sm] = heureDebut.split(":").map(Number);
  const [eh, em] = heureFin.split(":").map(Number);
  let current = sh * 60 + sm;
  const end = eh * 60 + em;
  while (current + duree <= end) {
    const h = Math.floor(current / 60), m = current % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    current += duree;
  }
  return slots;
}

// ── Props ──────────────────────────────────────────────────────────────────────
interface DisponibilitesViewProps {
  disponibilites: Disponibilite[];
  onAdd: (d: Omit<Disponibilite, "id" | "actif">) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  saving: boolean;
}

// ── Component ──────────────────────────────────────────────────────────────────
export default function DisponibilitesView({
  disponibilites,
  onAdd,
  onDelete,
  saving,
}: DisponibilitesViewProps) {
  const [newDispo, setNewDispo] = useState<Omit<Disponibilite, "id" | "actif">>({
    jour_semaine: 0,
    heure_debut: "08:00",
    heure_fin: "17:00",
    duree_consultation: 30,
  });
  const [localError, setLocalError] = useState("");

  const handleAdd = async () => {
    if (!newDispo.heure_debut || !newDispo.heure_fin) {
      setLocalError("Veuillez remplir les heures.");
      return;
    }
    if (newDispo.heure_debut >= newDispo.heure_fin) {
      setLocalError("L'heure de début doit être avant la fin.");
      return;
    }
    setLocalError("");
    await onAdd(newDispo);
  };

  const disposByJour = JOURS.map((jour, index) => ({
    jour,
    index,
    dispos: disponibilites.filter((d) => d.jour_semaine === index),
  }));

  const slots = computeSlots(newDispo.heure_debut, newDispo.heure_fin, newDispo.duree_consultation);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="grid grid-cols-3 gap-6">

        {/* ── Formulaire ajout ── */}
        <div className="col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 sticky top-6">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-1 h-5 rounded-full bg-blue-800" />
              <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <Plus size={15} className="text-blue-800" /> Ajouter une plage
              </h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Jour de la semaine</label>
                <select
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 text-sm"
                  value={newDispo.jour_semaine}
                  onChange={(e) => setNewDispo({ ...newDispo, jour_semaine: parseInt(e.target.value) })}
                >
                  {JOURS.map((j, i) => <option key={j} value={i}>{j}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Heure début</label>
                  <input type="time"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 text-sm"
                    value={newDispo.heure_debut}
                    onChange={(e) => { setNewDispo({ ...newDispo, heure_debut: e.target.value }); setLocalError(""); }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Heure fin</label>
                  <input type="time"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 text-sm"
                    value={newDispo.heure_fin}
                    onChange={(e) => { setNewDispo({ ...newDispo, heure_fin: e.target.value }); setLocalError(""); }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Durée par consultation</label>
                <select
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 text-sm"
                  value={newDispo.duree_consultation}
                  onChange={(e) => setNewDispo({ ...newDispo, duree_consultation: parseInt(e.target.value) })}
                >
                  <option value={15}>15 minutes</option>
                  <option value={20}>20 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>1 heure</option>
                </select>
              </div>
              {localError && (
                <p className="text-xs text-red-500 flex items-center gap-1">
                  <XCircle size={11} /> {localError}
                </p>
              )}
              {slots.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
                  <p className="text-xs font-semibold text-blue-800 mb-2 flex items-center gap-1">
                    <Clock size={12} /> Aperçu — {slots.length} créneau{slots.length > 1 ? "x" : ""}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {slots.map((s) => (
                      <span key={s} className="px-2 py-0.5 bg-white rounded-lg text-xs font-medium text-blue-800 border border-slate-300">{s}</span>
                    ))}
                  </div>
                </div>
              )}
              <button onClick={handleAdd} disabled={saving}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-800 hover:bg-blue-900 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {saving
                  ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Ajout...</>
                  : <><Save size={15} /> Ajouter cette plage</>
                }
              </button>
            </div>
          </div>
        </div>

        {/* ── Liste par jour ── */}
        <div className="col-span-2 space-y-3">
          {disposByJour.map(({ jour, dispos }) => (
            <div key={jour}
              className={`bg-white rounded-xl shadow-sm border border-slate-100 p-5 transition-opacity ${dispos.length === 0 ? "opacity-60" : ""}`}
            >
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${dispos.length > 0 ? "bg-blue-800 text-white" : "bg-slate-100 text-slate-400"}`}>
                  {jour.slice(0, 2)}
                </div>
                <div>
                  <p className="font-semibold text-slate-800 text-sm">{jour}</p>
                  <p className="text-xs text-slate-400">
                    {dispos.length === 0 ? "Aucune disponibilité" : `${dispos.length} plage${dispos.length > 1 ? "s" : ""} horaire${dispos.length > 1 ? "s" : ""}`}
                  </p>
                </div>
              </div>
              {dispos.length > 0 ? (
                <div className="space-y-2">
                  {dispos.map((d) => {
                    const slotCount = computeSlots(d.heure_debut, d.heure_fin, d.duree_consultation).length;
                    return (
                      <div key={d.id} className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-100 border border-slate-200">
                        <div className="flex items-center gap-3">
                          <Clock size={14} className="text-blue-800" />
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{d.heure_debut} — {d.heure_fin}</p>
                            <p className="text-xs text-slate-500">Consultation de {d.duree_consultation} min</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-medium text-blue-800 bg-white px-2 py-1 rounded-lg border border-slate-300">
                            {slotCount} créneau{slotCount > 1 ? "x" : ""}
                          </span>
                          <button onClick={() => d.id && onDelete(d.id)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-dashed border-slate-200">
                  <p className="text-xs text-slate-400 italic">Pas de consultation ce jour — ajoutez une plage horaire</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}