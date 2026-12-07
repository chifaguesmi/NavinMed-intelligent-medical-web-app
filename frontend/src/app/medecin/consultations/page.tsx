"use client";

import { useState, useEffect } from "react";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import docteurService from "@/services/docteurService";
import { authService } from "@/services/auth.service";
import {
  Search, Calendar, Plus, CheckCircle, Clock, Users,
  ChevronLeft, ChevronRight, Pencil, Trash2, FileText, Pill
} from "lucide-react";
import Link from "next/link";

type StatutType = "Terminée" | "En cours" | "En attente";

type ConsultationRow = {
  id: string;
  patient: string;
  patient_id?: string;
  age: number;
  date: string;
  motif: string;
  statut: StatutType;
  note_pdf_url?: string;
  docteur_id?: string;
};

const STATUT_STYLES: Record<StatutType, string> = {
  "Terminée": "bg-green-50 text-green-700 border-green-200",
  "En cours": "bg-orange-50 text-orange-700 border-orange-200",
  "En attente": "bg-blue-50 text-blue-700 border-blue-200",
};

const PAGE_SIZE = 5;

export default function ConsultationPage() {
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [consultations, setConsultations] = useState<ConsultationRow[]>([]);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const loadConsultations = async () => {
      try {
        const user = authService.getCurrentUser();
        const docteurId = user?.user_id || user?.id;
        if (!docteurId) return;
        const data = await docteurService.getConsultations(docteurId);
        const items = Array.isArray(data) ? data : data?.items || [];
        const mapped: ConsultationRow[] = items.map((c: {
          id: string;
          patient_nom: string;
          patient_id?: string;
          patient_age: string;
          date_consultation: string;
          motif: string;
          statut?: string;
          note?: string;
          note_pdf_url?: string;
        }) => {
          const dt = c.date_consultation ? new Date(c.date_consultation) : null;
          return {
            id: c.id,
            patient: c.patient_nom || "Inconnu",
            patient_id: c.patient_id,
            docteur_id: docteurId,
            age: parseInt(c.patient_age) || 0,
            date: dt ? dt.toLocaleString("fr-FR", {
              day: "2-digit", month: "2-digit", year: "numeric",
              hour: "2-digit", minute: "2-digit"
            }) : "--",
            motif: c.motif || "",
            statut: (c.statut || "En attente") as StatutType,
            note_pdf_url: c.note
              ? `/api/v1/medecins/${docteurId}/consultations/${c.id}/telecharger-pdf`
              : undefined, // ✅
          };
        });
        setConsultations(mapped);
      } catch (error) {
        console.error("Erreur chargement consultations:", error);
      }
    };
    loadConsultations();
  }, []);

  const filtered = consultations.filter((c) => {
    const matchSearch = c.patient.toLowerCase().includes(search.toLowerCase());
    const matchDate = dateFilter ? c.date.includes(dateFilter) : true;
    return matchSearch && matchDate;
  });

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const stats = {
    terminees: consultations.filter((c) => c.statut === "Terminée").length,
    enCours: consultations.filter((c) => c.statut === "En cours").length,
    total: consultations.length,
  };

  const handleStatutChange = async (id: string, newStatut: StatutType) => {
    setConsultations((prev) => prev.map((c) => c.id === id ? { ...c, statut: newStatut } : c));
    try {
      const user = authService.getCurrentUser();
      const docteurId = user?.user_id || user?.id;
      if (!docteurId) return;
      await docteurService.updateConsultationStatut(docteurId, id, newStatut);
    } catch {
      setConsultations((prev) => prev.map((c) => c.id === id ? { ...c, statut: c.statut } : c));
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Supprimer cette consultation ?")) return;
    try {
      const user = authService.getCurrentUser();
      const docteurId = user?.user_id || user?.id;
      if (!docteurId) return;
      await docteurService.deleteConsultation(docteurId, id);
      setConsultations((prev) => prev.filter((c) => c.id !== id));
    } catch {
      alert("Erreur lors de la suppression.");
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="ml-60 flex-1 p-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-navin-dark">Gestion des consultations</h1>
          <NotificationPanel />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="card-navin flex items-center gap-3 border-l-4 border-l-green-500">
            <div className="w-9 h-9 rounded-lg bg-green-50 flex items-center justify-center flex-shrink-0">
              <CheckCircle size={18} className="text-green-500" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Terminées</p>
              <p className="font-bold text-slate-800 text-lg">{stats.terminees}</p>
            </div>
          </div>
          <div className="card-navin flex items-center gap-3 border-l-4 border-l-orange-400">
            <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center flex-shrink-0">
              <Clock size={18} className="text-orange-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400">En cours</p>
              <p className="font-bold text-slate-800 text-lg">{stats.enCours}</p>
            </div>
          </div>
          <div className="card-navin flex items-center gap-3 border-l-4 border-l-navin-primary">
            <div className="w-9 h-9 rounded-lg bg-navin-light flex items-center justify-center flex-shrink-0">
              <Users size={18} className="text-navin-primary" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Total</p>
              <p className="font-bold text-slate-800 text-lg">{stats.total}</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mb-6">
          <div className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="text" placeholder="Rechercher par patient..."
              value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="input-navin pl-9 text-sm" />
          </div>
          <div className="relative">
            <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="date" value={dateFilter}
              onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
              className="input-navin pl-9 text-sm w-44" />
          </div>
          <Link href="/medecin/nouvelleconsultation" className="btn-navin flex items-center gap-2 ml-auto">
            <Plus size={16} /> Nouvelle consultation
          </Link>
        </div>

        {/* Table */}
        <div className="card-navin p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-navin-light border-b border-slate-200">
                <th className="text-left px-6 py-3 text-sm font-semibold text-navin-primary">Patient</th>
                <th className="text-left px-6 py-3 text-sm font-semibold text-navin-primary">Date & Heure</th>
                <th className="text-left px-6 py-3 text-sm font-semibold text-navin-primary">Motif</th>
                <th className="text-left px-6 py-3 text-sm font-semibold text-navin-primary">Statut</th>
                <th className="text-left px-6 py-3 text-sm font-semibold text-navin-primary">Notes PDF</th>
                <th className="text-left px-6 py-3 text-sm font-semibold text-navin-primary">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-400 text-sm">
                    Aucune consultation trouvée
                  </td>
                </tr>
              ) : (
                paginated.map((c, i) => (
                  <tr key={c.id} className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${i % 2 === 0 ? "" : "bg-slate-50/50"}`}>
                    <td className="px-6 py-4 text-sm text-slate-700 font-medium">
                      {c.patient} <span className="text-slate-400 font-normal">({c.age} ans)</span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">{c.date}</td>
                    <td className="px-6 py-4 text-sm text-slate-600">{c.motif}</td>
                    <td className="px-6 py-4">
                      <select value={c.statut}
                        onChange={(e) => handleStatutChange(c.id, e.target.value as StatutType)}
                        className={`text-xs font-medium px-3 py-1.5 rounded-lg border cursor-pointer focus:outline-none ${STATUT_STYLES[c.statut]}`}>
                        <option value="Terminée">Terminée</option>
                        <option value="En cours">En cours</option>
                        <option value="En attente">En attente</option>
                      </select>
                    </td>
                    <td className="px-6 py-4">
                      {c.note_pdf_url ? (
                        <button
                          onClick={async () => {
                            try {
                              const user = authService.getCurrentUser();
                              const docteurId = user?.user_id || user?.id;
                              const blob = await docteurService.downloadConsultationPDF(docteurId, c.id);
                              const url = window.URL.createObjectURL(blob);
                              window.open(url, "_blank");
                            } catch {
                              alert("Erreur lors du téléchargement du PDF.");
                            }
                          }}
                          className="flex items-center gap-1.5 text-xs text-navin-primary hover:underline font-medium"
                        >
                          <FileText size={13} />
                          Voir PDF
                        </button>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Link href={`/medecin/ordonnance?patient_id=${c.patient_id}&patient_nom=${encodeURIComponent(c.patient)}&docteur_id=${c.docteur_id}&consultation_id=${c.id}`}
                          className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center hover:bg-blue-500 group transition-colors" title="Voir ordonnance">
                          <Pill size={13} className="text-blue-500 group-hover:text-white" />
                        </Link>
                        <Link href={`/medecin/consultations/${c.id}/modifier`}
                          className="w-7 h-7 rounded-lg bg-navin-light flex items-center justify-center hover:bg-navin-primary group transition-colors" title="Modifier">
                          <Pencil size={13} className="text-navin-primary group-hover:text-white" />
                        </Link>
                        <button onClick={() => handleDelete(c.id)}
                          className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center hover:bg-red-500 group transition-colors" title="Supprimer">
                          <Trash2 size={13} className="text-red-500 group-hover:text-white" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center gap-2 mt-4">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-navin-light hover:text-navin-primary disabled:opacity-30 transition-colors">
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button key={p} onClick={() => setPage(p)}
                className={`w-8 h-8 rounded-full text-sm font-medium transition-colors ${page === p ? "bg-navin-primary text-white" : "text-slate-500 hover:bg-navin-light hover:text-navin-primary"}`}>
                {p}
              </button>
            ))}
            <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-navin-light hover:text-navin-primary disabled:opacity-30 transition-colors">
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </main>
      <MessagesPanel />
    </div>
  );
}