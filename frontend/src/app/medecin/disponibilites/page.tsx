"use client";

import { useState, useEffect } from "react";
import {
  Clock, Plus, Trash2, CheckCircle2, XCircle, Save,
} from "lucide-react";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import { authService } from "@/services/auth.service";
import api from "@/lib/api";

const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

type Disponibilite = {
  id?: string;
  jour_semaine: number;
  heure_debut: string;
  heure_fin: string;
  duree_consultation: number;
  actif?: boolean;
};

type Toast = { type: "success" | "error"; message: string } | null;

export default function DisponibilitesPage() {
  const [disponibilites, setDisponibilites] = useState<Disponibilite[]>([]);
  const [loading, setLoading]               = useState(true);
  const [saving, setSaving]                 = useState(false);
  const [toast, setToast]                   = useState<Toast>(null);
  const [docteurId, setDocteurId]           = useState("");

  // Formulaire ajout
  const [newDispo, setNewDispo] = useState<Disponibilite>({
    jour_semaine: 0,
    heure_debut: "08:00",
    heure_fin: "17:00",
    duree_consultation: 30,
  });

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  // ── Load disponibilités ────────────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        const user = authService.getCurrentUser();
        if (!user) return;
        const id = user.user_id || user.id;
        setDocteurId(id);
        const response = await api.get(`/disponibilites/docteur/${id}`);
        setDisponibilites(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // ── Ajouter disponibilité ──────────────────────────────────────────────────
  const handleAdd = async () => {
    if (!newDispo.heure_debut || !newDispo.heure_fin) {
      showToast("error", "Veuillez remplir les heures.");
      return;
    }
    if (newDispo.heure_debut >= newDispo.heure_fin) {
      showToast("error", "L'heure de début doit être avant l'heure de fin.");
      return;
    }

    setSaving(true);
    try {
      const response = await api.post(`/disponibilites/docteur/${docteurId}`, {
        jour_semaine: newDispo.jour_semaine,
        heure_debut: newDispo.heure_debut,
        heure_fin: newDispo.heure_fin,
        duree_consultation: newDispo.duree_consultation,
      });
      setDisponibilites((prev) => [...prev, response.data]);
      showToast("success", "Disponibilité ajoutée !");
    } catch {
      showToast("error", "Erreur lors de l'ajout.");
    } finally {
      setSaving(false);
    }
  };

  // ── Supprimer disponibilité ────────────────────────────────────────────────
  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/disponibilites/${id}`);
      setDisponibilites((prev) => prev.filter((d) => d.id !== id));
      showToast("success", "Disponibilité supprimée.");
    } catch {
      showToast("error", "Erreur lors de la suppression.");
    }
  };

  // Grouper par jour
  const disposByJour = JOURS.map((jour, index) => ({
    jour,
    index,
    dispos: disponibilites.filter((d) => d.jour_semaine === index),
  }));

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="ml-60 flex-1 flex items-center justify-center">
          <div className="text-slate-400 text-sm animate-pulse">Chargement...</div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="ml-60 flex-1 p-8">

        {/* Toast */}
        {toast && (
          <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border ${
            toast.type === "success"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}>
            {toast.type === "success"
              ? <CheckCircle2 size={16} className="text-green-500" />
              : <XCircle size={16} className="text-red-500" />}
            <p className="text-sm font-medium">{toast.message}</p>
          </div>
        )}

        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navin-dark">Mes disponibilités</h1>
            <p className="text-slate-400 text-sm mt-0.5">
              Définissez vos horaires de consultation — les patients pourront réserver selon ces créneaux
            </p>
          </div>
          <NotificationPanel />
        </div>

        <div className="grid grid-cols-3 gap-6">

          {/* ── Formulaire ajout ── */}
          <div className="col-span-1">
            <div className="card-navin sticky top-6">
              <div className="flex items-center gap-2 mb-5">
                <div className="w-1 h-5 rounded-full bg-navin-primary" />
                <h2 className="text-base font-semibold text-navin-dark flex items-center gap-2">
                  <Plus size={16} className="text-navin-primary" />
                  Ajouter une plage
                </h2>
              </div>

              <div className="space-y-4">
                {/* Jour */}
                <div>
                  <label className="label-navin">Jour de la semaine</label>
                  <select className="select-navin" value={newDispo.jour_semaine}
                    onChange={(e) => setNewDispo({ ...newDispo, jour_semaine: parseInt(e.target.value) })}>
                    {JOURS.map((j, i) => <option key={j} value={i}>{j}</option>)}
                  </select>
                </div>

                {/* Heure début */}
                <div>
                  <label className="label-navin">Heure de début</label>
                  <input type="time" className="input-navin" value={newDispo.heure_debut}
                    onChange={(e) => setNewDispo({ ...newDispo, heure_debut: e.target.value })} />
                </div>

                {/* Heure fin */}
                <div>
                  <label className="label-navin">Heure de fin</label>
                  <input type="time" className="input-navin" value={newDispo.heure_fin}
                    onChange={(e) => setNewDispo({ ...newDispo, heure_fin: e.target.value })} />
                </div>

                {/* Durée consultation */}
                <div>
                  <label className="label-navin">Durée par consultation</label>
                  <select className="select-navin" value={newDispo.duree_consultation}
                    onChange={(e) => setNewDispo({ ...newDispo, duree_consultation: parseInt(e.target.value) })}>
                    <option value={15}>15 minutes</option>
                    <option value={20}>20 minutes</option>
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>1 heure</option>
                  </select>
                </div>

                {/* Preview créneaux */}
                {newDispo.heure_debut && newDispo.heure_fin && newDispo.heure_debut < newDispo.heure_fin && (
                  <div className="p-3 rounded-xl bg-navin-light border border-navin-primary/20">
                    <p className="text-xs font-semibold text-navin-primary mb-2 flex items-center gap-1">
                      <Clock size={12} /> Aperçu des créneaux
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {(() => {
                        const slots = [];
                        const [sh, sm] = newDispo.heure_debut.split(":").map(Number);
                        const [eh, em] = newDispo.heure_fin.split(":").map(Number);
                        let current = sh * 60 + sm;
                        const end = eh * 60 + em;
                        while (current + newDispo.duree_consultation <= end) {
                          const h = Math.floor(current / 60);
                          const m = current % 60;
                          slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
                          current += newDispo.duree_consultation;
                        }
                        return slots.map((s) => (
                          <span key={s} className="px-2 py-0.5 bg-white rounded-lg text-xs font-medium text-navin-primary border border-navin-primary/20">
                            {s}
                          </span>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                <button onClick={handleAdd} disabled={saving}
                  className="btn-navin w-full justify-center flex items-center gap-2">
                  {saving
                    ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Ajout...</>
                    : <><Save size={15} /> Ajouter cette plage</>}
                </button>
              </div>
            </div>
          </div>

          {/* ── Planning ── */}
          <div className="col-span-2 space-y-4">
            {disposByJour.map(({ jour, index, dispos }) => (
              <div key={jour} className={`card-navin ${dispos.length === 0 ? "opacity-60" : ""}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                      dispos.length > 0 ? "bg-navin-primary text-white" : "bg-slate-100 text-slate-400"
                    }`}>
                      {jour.slice(0, 2)}
                    </div>
                    <div>
                      <p className="font-semibold text-navin-dark text-sm">{jour}</p>
                      <p className="text-xs text-slate-400">
                        {dispos.length === 0
                          ? "Aucune disponibilité"
                          : `${dispos.length} plage${dispos.length > 1 ? "s" : ""} horaire${dispos.length > 1 ? "s" : ""}`}
                      </p>
                    </div>
                  </div>
                </div>

                {dispos.length > 0 && (
                  <div className="space-y-2">
                    {dispos.map((d) => (
                      <div key={d.id}
                        className="flex items-center justify-between px-4 py-3 rounded-xl bg-navin-light border border-navin-primary/20">
                        <div className="flex items-center gap-3">
                          <Clock size={14} className="text-navin-primary" />
                          <div>
                            <p className="text-sm font-semibold text-navin-dark">
                              {d.heure_debut} — {d.heure_fin}
                            </p>
                            <p className="text-xs text-slate-500">
                              Consultation de {d.duree_consultation} min
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {/* Nombre de créneaux */}
                          {(() => {
                            const [sh, sm] = d.heure_debut.split(":").map(Number);
                            const [eh, em] = d.heure_fin.split(":").map(Number);
                            const total = Math.floor(((eh * 60 + em) - (sh * 60 + sm)) / d.duree_consultation);
                            return (
                              <span className="text-xs font-medium text-navin-primary bg-white px-2 py-1 rounded-lg border border-navin-primary/20">
                                {total} créneau{total > 1 ? "x" : ""}
                              </span>
                            );
                          })()}
                          <button onClick={() => d.id && handleDelete(d.id)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {dispos.length === 0 && (
                  <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-dashed border-slate-200">
                    <p className="text-xs text-slate-400 italic">
                      Pas de consultation ce jour — cliquez sur "Ajouter une plage" pour en définir une
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>
      <MessagesPanel />
    </div>
  );
}