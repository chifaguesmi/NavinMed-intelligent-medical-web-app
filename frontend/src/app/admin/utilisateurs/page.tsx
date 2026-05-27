"use client";

import { useEffect, useState } from "react";
import React from "react";
import {
  Search, Trash2, Loader2, User,
  Stethoscope, X, CheckCircle,
  XCircle, AlertTriangle, RefreshCw,
  ChevronDown, ChevronUp, UserCheck, Ban,
} from "lucide-react";
import api from "@/lib/api";

type Assistant = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  specialite: string | null;
  statut: string;
  avatar_url: string | null;
  created_at: string | null;
};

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

// ── Blocked-account banner (shown when a suspended/rejected user tries to log in) ──
// Call this component from your login page when the API returns a 403/ACCOUNT_BLOCKED error
export function BlockedAccountAlert({
  statut,
  onClose,
}: {
  statut: "SUSPENDU" | "REJETE";
  onClose: () => void;
}) {
  const isSuspended = statut === "SUSPENDU";
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 animate-fade-in border border-slate-100">
        <div className="flex flex-col items-center text-center gap-3">
          <div className={`w-14 h-14 rounded-full flex items-center justify-center ${isSuspended ? "bg-amber-50" : "bg-red-50"}`}>
            <Ban size={26} className={isSuspended ? "text-amber-500" : "text-red-500"} />
          </div>
          <div>
            <p className="font-bold text-navin-dark text-base">Accès refusé</p>
            <p className="text-sm text-slate-500 mt-1 leading-relaxed">
              {isSuspended
                ? "Votre compte est en attente de validation par un administrateur. Vous serez notifié dès son approbation."
                : "Votre compte a été rejeté. Veuillez contacter l'administrateur pour plus d'informations."}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-full mt-1 px-4 py-2.5 rounded-xl text-sm font-semibold bg-navin-primary text-white hover:opacity-90 transition-opacity">
            Compris
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Expandable assistant row ──────────────────────────────────────────────────
function AssistantRow({ doctorId, isExpanded }: { doctorId: string; isExpanded: boolean }) {
  const [assistants, setAssistants] = useState<Assistant[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetched, setFetched] = useState(false);

  useEffect(() => {
    if (!isExpanded || fetched) return;
    setLoading(true);
    api
      // ✅ CORRECTION : Bon endpoint pour récupérer les assistants d'un médecin
      .get(`/assistants/docteur/${doctorId}`)
      .then((res) => {
        setAssistants(res.data);
        setFetched(true);
      })
      .catch((err) => {
        console.error("Erreur récupération assistants:", err);
        setAssistants([]);
      })
      .finally(() => setLoading(false));
  }, [isExpanded, doctorId, fetched]);

  if (!isExpanded) return null;

  return (
    <tr>
      <td colSpan={7} className="px-0 py-0 bg-slate-50/80 border-b border-slate-100">
        {/* Animated slide-down wrapper */}
        <div
          style={{
            overflow: "hidden",
            animation: "slideDown 0.28s cubic-bezier(0.4,0,0.2,1) forwards",
          }}
        >
          <style>{`
            @keyframes slideDown {
              from { max-height: 0; opacity: 0; }
              to   { max-height: 600px; opacity: 1; }
            }
          `}</style>

          <div className="px-6 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
              <UserCheck size={13} />
              Assistants liés
            </p>

            {loading && (
              <div className="flex items-center gap-2 text-slate-400 py-2">
                <Loader2 size={14} className="animate-spin" />
                <span className="text-xs">Chargement…</span>
              </div>
            )}

            {!loading && assistants.length === 0 && (
              <p className="text-xs text-slate-400 italic py-1">Aucun assistant lié à ce médecin.</p>
            )}

            {!loading && assistants.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {assistants.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-sm"
                  >
                    {a.avatar_url ? (
                      <img src={a.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-navin-light flex items-center justify-center text-navin-primary text-[10px] font-bold flex-shrink-0">
                        {a.prenom[0]}{a.nom[0]}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-navin-dark truncate">
                        {a.prenom} {a.nom}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">{a.email}</p>
                    </div>
                    <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUT_BADGE[a.statut] ?? "bg-slate-100 text-slate-500"}`}>
                      {STATUT_LABEL[a.statut] ?? a.statut}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function UtilisateursPage() {
  const [users, setUsers] = useState<Utilisateur[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmUser, setConfirmUser] = useState<Utilisateur | null>(null);
  const [confirmAssistantCount, setConfirmAssistantCount] = useState(0);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [visible, setVisible] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchUsers = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setVisible(false);
    try {
      const params: Record<string, string> = { role: "DOCTEUR" };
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

  // Fetch assistant count before showing confirm modal
  const handleDeleteClick = async (u: Utilisateur) => {
    let count = 0;
    try {
      // ✅ CORRECTION : Bon endpoint
      const res = await api.get(`/assistants/docteur/${u.id}`);
      count = Array.isArray(res.data) ? res.data.length : 0;
    } catch {
      count = 0;
    }
    setConfirmAssistantCount(count);
    setConfirmUser(u);
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmUser) return;
    setDeleting(confirmUser.id);
    setConfirmUser(null);
    try {
      // The backend should cascade-delete assistants; passing a flag for explicitness
      await api.delete(`/admin/utilisateurs/${confirmUser.id}`, {
        params: { cascade_assistants: true },
      });
      showToast(
        "success",
        `Dr. ${confirmUser.prenom} ${confirmUser.nom} et ses assistants ont été supprimés.`
      );
      setUsers((prev) => prev.filter((u) => u.id !== confirmUser.id));
      if (expandedId === confirmUser.id) setExpandedId(null);
    } catch {
      showToast("error", "Erreur lors de la suppression.");
    } finally {
      setDeleting(null);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const utilisateurs = users.filter(
    (u) =>
      !search ||
      u.nom.toLowerCase().includes(search.toLowerCase()) ||
      u.prenom.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  const medecins = users.filter((u) => u.role === "DOCTEUR").length;
  const enAttente = users.filter((u) => u.statut === "SUSPENDU").length;

  return (
    <div className="space-y-6">

      {/* ── Toast ─────────────────────────────────────────────────────── */}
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

      {/* ── Confirm modal ─────────────────────────────────────────────── */}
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
            <p className="text-sm text-slate-600 mb-2">
              Voulez-vous supprimer définitivement{" "}
              <span className="font-semibold text-navin-dark">
                Dr. {confirmUser.prenom} {confirmUser.nom}
              </span>{" "}?
            </p>
            {/* Cascade warning */}
            {confirmAssistantCount > 0 && (
              <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 mb-4">
                <AlertTriangle size={14} className="text-amber-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700 leading-relaxed">
                  <span className="font-semibold">{confirmAssistantCount} assistant{confirmAssistantCount > 1 ? "s" : ""} lié{confirmAssistantCount > 1 ? "s" : ""}</span> à ce médecin sera également supprimé{confirmAssistantCount > 1 ? "s" : ""} automatiquement.
                </p>
              </div>
            )}
            <div className="flex gap-3 mt-3">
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

      {/* ── Header ────────────────────────────────────────────────────── */}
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

      {/* ── Summary cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card-navin flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0">
            <Stethoscope size={18} className="text-navin-primary" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{medecins}</p>
            <p className="text-xs text-slate-400">Médecins</p>
          </div>
        </div>
        <div
          className="card-navin flex items-center gap-3 cursor-pointer hover:border-amber-300 transition-colors"
          onClick={() => setStatutFilter("SUSPENDU")}>
          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={18} className="text-amber-500" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{enAttente}</p>
            <p className="text-xs text-slate-400">En attente</p>
          </div>
        </div>
      </div>

      {/* ── Filters ───────────────────────────────────────────────────── */}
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
            onClick={() => { setStatutFilter(""); setSearch(""); }}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium bg-red-50 text-red-600 hover:bg-red-100 transition-colors">
            <X size={14} /> Réinitialiser
          </button>
        )}
      </div>

      {/* ── Loading ───────────────────────────────────────────────────── */}
      {loading && (
        <div className="flex justify-center py-20">
          <Loader2 size={32} className="animate-spin text-navin-primary" />
        </div>
      )}

      {/* ── Empty state ───────────────────────────────────────────────── */}
      {!loading && utilisateurs.length === 0 && (
        <div className="card-navin text-center py-20">
          <User size={48} className="mx-auto mb-4 text-slate-300" />
          <p className="font-semibold text-navin-dark">Aucun utilisateur trouvé</p>
          <p className="text-sm text-slate-400 mt-1">Essayez de modifier les filtres</p>
        </div>
      )}

      {/* ── Table ─────────────────────────────────────────────────────── */}
      {!loading && utilisateurs.length > 0 && (
        <div className="card-navin !p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  {["", "Utilisateur", "Rôle", "Spécialité", "Patients", "Statut", "Inscrit le", ""].map((h, i) => (
                    <th
                      key={i}
                      className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider text-slate-400">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {utilisateurs.map((u, i) => (
                  <React.Fragment key={u.id}>
                    {/* ── Doctor row ── */}
                    <tr
                      className={`hover:bg-slate-50 transition-all duration-200 group cursor-pointer ${expandedId === u.id ? "bg-slate-50/60" : ""}`}
                      style={{
                        opacity: visible ? 1 : 0,
                        transform: visible ? "translateY(0)" : "translateY(8px)",
                        transition: `opacity 0.3s ease ${i * 30}ms, transform 0.3s ease ${i * 30}ms, background 0.15s`,
                      }}
                      onClick={() => toggleExpand(u.id)}
                    >
                      {/* Expand toggle */}
                      <td className="px-3 py-3 w-8">
                        <span className={`text-slate-300 transition-transform duration-200 inline-flex ${expandedId === u.id ? "text-navin-primary" : ""}`}>
                          {expandedId === u.id
                            ? <ChevronUp size={14} />
                            : <ChevronDown size={14} />}
                        </span>
                      </td>

                      {/* Utilisateur */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {u.avatar_url ? (
                            <img src={u.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-navin-light flex items-center justify-center text-navin-primary text-xs font-bold flex-shrink-0">
                              {u.prenom[0]}{u.nom[0]}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-navin-dark truncate">
                              Dr. {u.prenom} {u.nom}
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
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUT_BADGE[u.statut] ?? "bg-slate-100 text-slate-500"}`}>
                          {STATUT_LABEL[u.statut] ?? u.statut}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-400">
                          {u.created_at ? new Date(u.created_at).toLocaleDateString("fr-FR") : "—"}
                        </span>
                      </td>

                      {/* Action — stop propagation so click doesn't toggle expand */}
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleDeleteClick(u)}
                          disabled={deleting === u.id}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-500 hover:bg-red-100 transition-colors disabled:opacity-40 opacity-0 group-hover:opacity-100">
                          {deleting === u.id
                            ? <Loader2 size={12} className="animate-spin" />
                            : <Trash2 size={12} />}
                          Supprimer
                        </button>
                      </td>
                    </tr>

                    {/* ── Assistants slide-down row ── */}
                    <AssistantRow
                      doctorId={u.id}
                      isExpanded={expandedId === u.id}
                    />
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}