"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import AjouterSecretaireModal from "@/components/assistants/AjouterSecretaireModal";
import {
  Users, LayoutGrid, List, Search, Trash2,
  Mail, Phone, CheckCircle, PauseCircle, Loader2, Eye,
  UserPlus, KeyRound, PlayCircle,
} from "lucide-react";
import { authService } from "@/services/auth.service";
import api from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const toAbsolute = (url?: string) => {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
};

// ── Types ──────────────────────────────────────────────────────────────────
type Statut = "ACTIF" | "SUSPENDU";

type Assistant = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  specialite: string;
  statut: Statut;
  photo_url?: string;
};

// ── Statut styles ──────────────────────────────────────────────────────────
const STATUT_STYLES: Record<Statut, string> = {
  ACTIF:    "bg-green-50 text-green-700 border border-green-200",
  SUSPENDU: "bg-orange-50 text-orange-600 border border-orange-200",
};
const STATUT_ICONS: Record<Statut, React.ReactNode> = {
  ACTIF:    <CheckCircle  size={12} className="text-green-500" />,
  SUSPENDU: <PauseCircle  size={12} className="text-orange-400" />,
};
const STATUT_LABELS: Record<Statut, string> = {
  ACTIF:    "Actif",
  SUSPENDU: "Suspendu",
};

// ── Toast helper ───────────────────────────────────────────────────────────
function useToast() {
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const show = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };
  return { toast, show };
}

// ── Avatar ─────────────────────────────────────────────────────────────────
function Avatar({ a, size = "lg" }: { a: Assistant; size?: "sm" | "lg" }) {
  const url = toAbsolute(a.photo_url);
  const cls = size === "lg"
    ? "w-12 h-12 rounded-2xl text-sm"
    : "w-9 h-9 rounded-xl text-xs";
  return (
    <div className={`${cls} bg-navin-light flex items-center justify-center flex-shrink-0 overflow-hidden`}>
      {url
        ? <img src={url} alt={`${a.prenom} ${a.nom}`} className="w-full h-full object-cover"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
        : <span className="font-bold text-navin-primary">{a.prenom?.[0]}{a.nom?.[0]}</span>}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────
export default function AssistantsPage() {
  const router = useRouter();
  const { toast, show: showToast } = useToast();

  const [assistants,    setAssistants]    = useState<Assistant[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [view,          setView]          = useState<"cards" | "table">("cards");
  const [search,        setSearch]        = useState("");
  const [filterStatut,  setFilterStatut]  = useState<"tous" | Statut>("tous");
  const [currentUserId, setCurrentUserId] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showModal,     setShowModal]     = useState(false);

  // ── Load ─────────────────────────────────────────────────────────────────
  const fetchAssistants = async (userId: string) => {
    const res = await api.get(`/assistants/docteur/${userId}`);
    const all: Assistant[] = (Array.isArray(res.data) ? res.data : [])
      .map((a: any) => ({
        id:         a.id,
        nom:        a.nom ?? "",
        prenom:     a.prenom ?? "",
        email:      a.email ?? "",
        telephone:  a.telephone ?? "",
        specialite: a.specialite ?? "Secrétariat médical",
        statut:     a.statut?.toUpperCase() === "SUSPENDU" ? "SUSPENDU" : "ACTIF",
        photo_url:  a.photo_url ?? "",
      }));
    setAssistants(all);
  };

  useEffect(() => {
    const init = async () => {
      try {
        const user = authService.getCurrentUser();
        setCurrentUserId(user.user_id);
        await fetchAssistants(user.user_id);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  // ── Toggle suspend / reactivate ───────────────────────────────────────────
  const toggleSuspend = async (a: Assistant) => {
    const newStatut = a.statut === "ACTIF" ? "SUSPENDU" : "ACTIF";
    const label     = a.statut === "ACTIF" ? "suspendu" : "réactivé";
   setActionLoading(a.id);
    try {
      await api.patch(`/assistants/${a.id}/statut`, { statut: newStatut });
      setAssistants(prev =>
        prev.map(x => x.id === a.id ? { ...x, statut: newStatut } : x)
      );
      showToast("success", `${a.prenom} ${a.nom} ${label} avec succès.`);
    } catch {
      showToast("error", "Erreur lors du changement de statut.");
    } finally {
      setActionLoading(null);
   }
  };

  // ── Reset password ────────────────────────────────────────────────────────
  const resetPassword = async (a: Assistant) => {
    if (!confirm(`Réinitialiser le mot de passe de ${a.prenom} ${a.nom} ? Un email lui sera envoyé.`)) return;
    setActionLoading(`pwd-${a.id}`);
    try {
      await api.post(`/assistants/${a.id}/reset-password`);
      showToast("success", `Nouveau mot de passe envoyé à ${a.email}.`);
    } catch {
      showToast("error", "Erreur lors de la réinitialisation.");
    } finally {
      setActionLoading(null);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const deleteAssistant = async (a: Assistant) => {
    if (!confirm(`Supprimer définitivement le compte de ${a.prenom} ${a.nom} ?`)) return;
    setActionLoading(`del-${a.id}`);
    try {
      await api.delete(`/assistants/${a.id}`);
      setAssistants(prev => prev.filter(x => x.id !== a.id));
      showToast("success", `Compte de ${a.prenom} ${a.nom} supprimé.`);
    } catch {
      showToast("error", "Erreur lors de la suppression.");
    } finally {
      setActionLoading(null);
    }
  };

  // ── Filtered list ─────────────────────────────────────────────────────────
  const filtered = assistants.filter((a) => {
    const matchSearch  = `${a.nom} ${a.prenom} ${a.email}`.toLowerCase().includes(search.toLowerCase());
    const matchStatut  = filterStatut === "tous" || a.statut === filterStatut;
    return matchSearch && matchStatut;
  });

  // ── Stats ─────────────────────────────────────────────────────────────────
  const stats = [
    {
      label: "Total", icon: Users, color: "border-l-navin-primary",
      bg: "bg-navin-light", textColor: "text-navin-primary",
      value: assistants.length,
    },
    {
      label: "Actifs", icon: CheckCircle, color: "border-l-green-500",
      bg: "bg-green-50", textColor: "text-green-600",
      value: assistants.filter(a => a.statut === "ACTIF").length,
    },
    {
      label: "Suspendus", icon: PauseCircle, color: "border-l-orange-400",
      bg: "bg-orange-50", textColor: "text-orange-500",
      value: assistants.filter(a => a.statut === "SUSPENDU").length,
    },
  ];

  // ── Action buttons (shared between cards and table) ───────────────────────
  const ActionButtons = ({ a, compact = false }: { a: Assistant; compact?: boolean }) => {
    const isSuspending  = actionLoading === a.id;
    const isResetting   = actionLoading === `pwd-${a.id}`;
    const isDeleting    = actionLoading === `del-${a.id}`;
    const anyLoading    = isSuspending || isResetting || isDeleting;

    const btnBase = compact
      ? "w-8 h-8 rounded-lg flex items-center justify-center transition-colors disabled:opacity-40"
      : "w-8 h-8 rounded-xl flex items-center justify-center transition-colors border border-slate-200 disabled:opacity-40";

    return (
      <div className="flex items-center gap-2">
        {/* View profile */}
        <button
          onClick={() => router.push(`/medecin/profil/assistant/${a.id}`)}
          className={`${btnBase} text-slate-400 hover:bg-navin-light hover:text-navin-primary`}
          title="Voir le profil"
        >
          <Eye size={14} />
        </button>

        {/* Reset password */}
        <button
          onClick={() => resetPassword(a)}
          disabled={anyLoading}
          className={`${btnBase} text-slate-400 hover:bg-blue-50 hover:text-blue-500`}
          title="Réinitialiser le mot de passe"
        >
          {isResetting
            ? <Loader2 size={14} className="animate-spin" />
            : <KeyRound size={14} />}
        </button>

        {/* Suspend / Reactivate */}
        {a.statut === "ACTIF" ? (
          <button
            onClick={() => toggleSuspend(a)}
            disabled={anyLoading}
            className={`${btnBase} text-slate-400 hover:bg-orange-50 hover:text-orange-500`}
            title="Suspendre l'accès"
          >
            {isSuspending
              ? <Loader2 size={14} className="animate-spin" />
              : <PauseCircle size={14} />}
          </button>
        ) : (
          <button
            onClick={() => toggleSuspend(a)}
            disabled={anyLoading}
            className={`${btnBase} text-slate-400 hover:bg-green-50 hover:text-green-500`}
            title="Réactiver l'accès"
          >
            {isSuspending
              ? <Loader2 size={14} className="animate-spin" />
              : <PlayCircle size={14} />}
          </button>
        )}

        {/* Delete */}
        <button
          onClick={() => deleteAssistant(a)}
          disabled={anyLoading}
          className={`${btnBase} text-slate-300 hover:bg-red-50 hover:text-red-400 ${compact ? "" : "ml-auto"}`}
          title="Supprimer le compte"
        >
          {isDeleting
            ? <Loader2 size={14} className="animate-spin text-red-400" />
            : <Trash2 size={14} />}
        </button>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="ml-60 flex-1 p-8">

        {/* Toast */}
        {toast && (
          <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border max-w-sm ${
            toast.type === "success"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}>
            {toast.type === "success"
              ? <CheckCircle size={16} className="text-green-500 flex-shrink-0" />
              : <PauseCircle size={16} className="text-red-500 flex-shrink-0" />}
            <p className="text-sm font-medium">{toast.message}</p>
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navin-dark">Gestion des Secrétaires</h1>
            <p className="text-slate-400 text-sm mt-0.5">Ajoutez et gérez les secrétaires de votre cabinet</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowModal(true)}
              className="btn-navin flex items-center gap-2"
            >
              <UserPlus size={16} /> Ajouter une secrétaire
            </button>
            <NotificationPanel />
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {stats.map((s) => (
            <div key={s.label} className={`card-navin flex items-center gap-4 border-l-4 ${s.color}`}>
              <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
                <s.icon size={18} className={s.textColor} />
              </div>
              <div>
                <p className="text-xs text-slate-400">{s.label}</p>
                <p className="text-2xl font-bold text-slate-800">{s.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filters + view toggle */}
        <div className="flex items-center justify-between mb-5 gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text" placeholder="Rechercher une secrétaire..."
                value={search} onChange={(e) => setSearch(e.target.value)}
                className="input-navin pl-9 text-sm"
              />
            </div>
            {(["tous", "ACTIF", "SUSPENDU"] as const).map((s) => (
              <button key={s} onClick={() => setFilterStatut(s)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  filterStatut === s
                    ? "bg-navin-primary text-white shadow-sm"
                    : "bg-white text-slate-500 border border-slate-200 hover:border-navin-primary hover:text-navin-primary"
                }`}>
                {s === "tous" ? "Tous" : s === "ACTIF" ? "Actif" : "Suspendu"}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
            <button onClick={() => setView("cards")}
              className={`p-2 rounded-lg transition-colors ${view === "cards" ? "bg-navin-primary text-white" : "text-slate-400 hover:text-navin-primary"}`}>
              <LayoutGrid size={16} />
            </button>
            <button onClick={() => setView("table")}
              className={`p-2 rounded-lg transition-colors ${view === "table" ? "bg-navin-primary text-white" : "text-slate-400 hover:text-navin-primary"}`}>
              <List size={16} />
            </button>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex justify-center py-20">
            <Loader2 size={32} className="animate-spin text-navin-primary" />
          </div>
        )}

        {/* ── Cards view ── */}
        {!loading && view === "cards" && (
          <div className="grid grid-cols-3 gap-5">
            {filtered.map((a) => (
              <div key={a.id} className={`card-navin hover:shadow-md transition-shadow ${
                a.statut === "SUSPENDU" ? "opacity-70" : ""
              }`}>
                {/* Card header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3 cursor-pointer min-w-0"
                    onClick={() => router.push(`/medecin/profil/assistant/${a.id}`)}>
                    <Avatar a={a} size="lg" />
                    <div className="min-w-0">
                      <p className="font-bold text-navin-dark text-sm hover:text-navin-primary transition-colors truncate">
                        {a.prenom} {a.nom}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">{a.specialite}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1 flex-shrink-0 ml-2 ${STATUT_STYLES[a.statut]}`}>
                    {STATUT_ICONS[a.statut]} {STATUT_LABELS[a.statut]}
                  </span>
                </div>

                {/* Contact info */}
                <div className="space-y-2 mb-4">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Mail size={12} className="text-slate-400 flex-shrink-0" />
                    <span className="truncate">{a.email}</span>
                  </div>
                  {a.telephone && (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Phone size={12} className="text-slate-400 flex-shrink-0" /> {a.telephone}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-slate-100">
                  <ActionButtons a={a} />
                </div>
              </div>
            ))}

            {/* Empty state */}
            {filtered.length === 0 && (
              <div className="col-span-3 flex flex-col items-center justify-center py-20 text-slate-300">
                <Users size={36} className="mb-3" />
                <p className="font-semibold text-slate-400 mb-1">Aucune secrétaire trouvée</p>
                <p className="text-xs text-slate-300">
                  {search ? "Essayez un autre terme de recherche" : "Cliquez sur « Ajouter une secrétaire » pour commencer"}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── Table view ── */}
        {!loading && view === "table" && (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {["Secrétaire", "Contact", "Spécialité", "Statut", "Actions"].map((h) => (
                    <th key={h} className="text-left px-5 py-3 text-xs font-bold text-slate-500 uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((a) => (
                  <tr key={a.id} className={`hover:bg-slate-50 transition-colors ${a.statut === "SUSPENDU" ? "opacity-60" : ""}`}>
                    <td className="px-5 py-3 cursor-pointer"
                      onClick={() => router.push(`/medecin/profil/assistant/${a.id}`)}>
                      <div className="flex items-center gap-3">
                        <Avatar a={a} size="sm" />
                        <p className="font-semibold text-navin-dark hover:text-navin-primary transition-colors">
                          {a.prenom} {a.nom}
                        </p>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-slate-600">{a.email}</p>
                      {a.telephone && <p className="text-xs text-slate-400 mt-0.5">{a.telephone}</p>}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{a.specialite}</td>
                    <td className="px-5 py-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1 w-fit ${STATUT_STYLES[a.statut]}`}>
                        {STATUT_ICONS[a.statut]} {STATUT_LABELS[a.statut]}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <ActionButtons a={a} compact />
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-14 text-slate-400">
                      <Users size={28} className="mx-auto mb-2 text-slate-300" />
                      Aucune secrétaire trouvée
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Modal */}
      {showModal && currentUserId && (
        <AjouterSecretaireModal
          docteurId={currentUserId}
          onClose={() => setShowModal(false)}
          onSuccess={async () => {
            await fetchAssistants(currentUserId);
          }}
        />
      )}

      <MessagesPanel />
    </div>
  );
}