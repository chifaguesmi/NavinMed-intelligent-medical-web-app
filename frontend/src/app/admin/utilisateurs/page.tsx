"use client";

import { useEffect, useState } from "react";
import {
  Search, Trash2, Loader2, User,
  Stethoscope, X, CheckCircle,
  XCircle, AlertTriangle, RefreshCw,
} from "lucide-react";
import api from "@/lib/api";

type Utilisateur = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  specialite: string | null;
  hopital: string | null;
  statut: string;
  nb_patients: number;
  created_at: string | null;
  avatar_url: string | null;
};

const STATUT_BADGE: Record<string, string> = {
  ACCEPTE: "bg-green-100 text-green-700",
  SUSPENDU: "bg-amber-100 text-amber-700",
  REJETE: "bg-red-100 text-red-700",
  EN_ATTENTE: "bg-blue-100 text-blue-700",
};

const STATUT_LABEL: Record<string, string> = {
  ACCEPTE: "Accepté",
  SUSPENDU: "En attente",
  REJETE: "Rejeté",
  EN_ATTENTE: "En attente",
};

export default function UtilisateursPage() {
  const [users, setUsers] = useState<Utilisateur[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmUser, setConfirmUser] = useState<Utilisateur | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [visible, setVisible] = useState(false);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchUsers = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setVisible(false);
    try {
      const params: Record<string, string> = { role: "DOCTEUR" }; // ← toujours DOCTEUR
      if (statutFilter) params.statut = statutFilter;
      const res = await api.get("/admin/utilisateurs-details", { params });
      setUsers(res.data);
      setTimeout(() => setVisible(true), 50);
    } catch {
      showToast("error", "Impossible de charger les utilisateurs.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchUsers(); }, [statutFilter]);

  const handleDeleteConfirmed = async () => {
    if (!confirmUser) return;
    setDeleting(confirmUser.id);
    setConfirmUser(null);
    try {
      await api.delete(`/admin/utilisateurs/${confirmUser.id}`);
      showToast("success", `${confirmUser.prenom} ${confirmUser.nom} supprimé.`);
      setUsers((prev) => prev.filter((u) => u.id !== confirmUser.id));
    } catch {
      showToast("error", "Erreur lors de la suppression.");
    } finally {
      setDeleting(null);
    }
  };

  // Search filter applied on top of the already-fetched (role/statut-filtered) list
  const utilisateurs = users.filter((u) =>
    !search ||
    u.nom.toLowerCase().includes(search.toLowerCase()) ||
    u.prenom.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  // ✅ Stats always computed from the FULL `users` array so they
  //    never zero-out when a role/statut filter is active.
  const medecins = users.filter((u) => u.role === "DOCTEUR").length;

  const enAttente = users.filter((u) => u.statut === "SUSPENDU").length;

  return (
    <div className="space-y-6">

      {/* ── Toast ───────────────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border max-w-sm transition-all duration-300 ${toast.type === "success"
          ? "bg-green-50 border-green-200 text-green-800"
          : "bg-red-50 border-red-200 text-red-800"
          }`}>
          {toast.type === "success"
            ? <CheckCircle size={18} className="text-green-500 flex-shrink-0" />
            : <XCircle size={18} className="text-red-500 flex-shrink-0" />}
          <p className="text-sm font-medium">{toast.message}</p>
        </div>
      )}

      {/* ── Confirm modal ───────────────────────────────────────────── */}
      {confirmUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4 animate-fade-in">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                <AlertTriangle size={18} className="text-red-600" />
              </div>
              <div>
                <p className="font-bold text-navin-dark text-sm">Confirmer la suppression</p>
                <p className="text-xs text-slate-400">Cette action est irréversible</p>
              </div>
            </div>
            <p className="text-sm text-slate-600 mb-5">
              Voulez-vous supprimer définitivement{" "}
              <span className="font-semibold text-navin-dark">
                {confirmUser.role === "DOCTEUR" ? "Dr. " : ""}
                {confirmUser.prenom} {confirmUser.nom}
              </span>{" "}?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmUser(null)}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors">
                Annuler
              </button>
              <button
                onClick={handleDeleteConfirmed}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition-colors">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navin-dark">Utilisateurs</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {utilisateurs.length} utilisateur{utilisateurs.length !== 1 ? "s" : ""} trouvé{utilisateurs.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          onClick={() => fetchUsers(true)}
          disabled={refreshing}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors">
          <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
          Actualiser
        </button>
      </div>

      {/* ── Summary cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4">
        {/* Médecins */}
        <div className="card-navin flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0">
            <Stethoscope size={18} className="text-navin-primary" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{medecins}</p>
            <p className="text-xs text-slate-400">Médecins</p>
          </div>
        </div>

        {/* En attente */}
        <div
          className="card-navin flex items-center gap-3 cursor-pointer hover:border-amber-300 transition-colors"
          onClick={() => { setStatutFilter("SUSPENDU"); }}>
          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={18} className="text-amber-500" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{enAttente}</p>
            <p className="text-xs text-slate-400">En attente</p>
          </div>
        </div>
      </div>

      {/* ── Filters ─────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher par nom, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-navin pl-9"
          />
        </div>

        <div className="md:w-48">
          <select
            value={statutFilter}
            onChange={(e) => setStatutFilter(e.target.value)}
            className="select-navin">
            <option value="">Tous les statuts</option>
            <option value="ACCEPTE">Accepté</option>
            <option value="SUSPENDU">En attente</option>
            <option value="REJETE">Rejeté</option>
          </select>
        </div>
        {(statutFilter || search) && (
          <button
            onClick={() => { setRoleFilter(""); setStatutFilter(""); setSearch(""); }}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium bg-red-50 text-red-600 hover:bg-red-100 transition-colors">
            <X size={14} /> Réinitialiser
          </button>
        )}
      </div>

      {/* ── Loading ─────────────────────────────────────────────────── */}
      {loading && (
        <div className="flex justify-center py-20">
          <Loader2 size={32} className="animate-spin text-navin-primary" />
        </div>
      )}

      {/* ── Empty state ─────────────────────────────────────────────── */}
      {!loading && utilisateurs.length === 0 && (
        <div className="card-navin text-center py-20">
          <User size={48} className="mx-auto mb-4 text-slate-300" />
          <p className="font-semibold text-navin-dark">Aucun utilisateur trouvé</p>
          <p className="text-sm text-slate-400 mt-1">Essayez de modifier les filtres</p>
        </div>
      )}

      {/* ── Table ───────────────────────────────────────────────────── */}
      {!loading && utilisateurs.length > 0 && (
        <div className="card-navin !p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  {["Utilisateur", "Rôle", "Spécialité", "Patients", "Statut", "Inscrit le", ""].map((h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider text-slate-400">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {utilisateurs.map((u, i) => (
                  <tr
                    key={u.id}
                    className="hover:bg-slate-50 transition-all duration-200 group"
                    style={{
                      opacity: visible ? 1 : 0,
                      transform: visible ? "translateY(0)" : "translateY(8px)",
                      transition: `opacity 0.3s ease ${i * 30}ms, transform 0.3s ease ${i * 30}ms, background 0.15s`,
                    }}>

                    {/* Utilisateur */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {u.avatar_url ? (
                          <img
                            src={u.avatar_url}
                            alt=""
                            className="w-9 h-9 rounded-full object-cover flex-shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-navin-light flex items-center justify-center text-navin-primary text-xs font-bold flex-shrink-0">
                            {u.prenom[0]}{u.nom[0]}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-navin-dark truncate">
                            {u.role === "DOCTEUR" ? "Dr. " : ""}{u.prenom} {u.nom}
                          </p>
                          <p className="text-xs text-slate-400 truncate">{u.email}</p>
                        </div>
                      </div>
                    </td>

                    {/* Rôle */}
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-navin-light text-navin-primary">
                        <Stethoscope size={11} />
                        Médecin
                      </span>
                    </td>

                    {/* Spécialité */}
                    <td className="px-4 py-3">
                      <span className="text-xs text-slate-500">{u.specialite || "—"}</span>
                    </td>

                    {/* Patients */}
                    <td className="px-4 py-3">
                      <span className="font-semibold text-navin-dark">{u.nb_patients}</span>
                    </td>

                    {/* Statut */}
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUT_BADGE[u.statut] ?? "bg-slate-100 text-slate-500"
                        }`}>
                        {STATUT_LABEL[u.statut] ?? u.statut}
                      </span>
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3">
                      <span className="text-xs text-slate-400">
                        {u.created_at
                          ? new Date(u.created_at).toLocaleDateString("fr-FR")
                          : "—"}
                      </span>
                    </td>

                    {/* Action */}
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setConfirmUser(u)}
                        disabled={deleting === u.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-500 hover:bg-red-100 transition-colors disabled:opacity-40 opacity-0 group-hover:opacity-100">
                        {deleting === u.id
                          ? <Loader2 size={12} className="animate-spin" />
                          : <Trash2 size={12} />}
                        Supprimer
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}