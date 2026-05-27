"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import NotificationPanel from "@/components/ui/NotificationPanel";
import {
  Search,
  UserPlus,
  Filter,
  X,
  Phone,
  Mail,
  Calendar,
  ChevronRight,
} from "lucide-react";
import MessagesPanel from "@/components/ui/MessagesPanel";
import { patientService } from "@/services/patient.service";
import { assistantService } from "@/services/assistant.service";

type FollowUpTone = "success" | "warning" | "danger";

type Patient = {
  id: string;
  name: string;
  age: number;
  dateNaissance: string;
  lastVisit: string;
  telephone: string;
  email: string;
  followUpStatus: string;
  followUpTone: FollowUpTone;
};

const TONE_BADGE: Record<FollowUpTone, string> = {
  success: "bg-green-500 text-white",
  warning: "bg-orange-400 text-white",
  danger: "bg-red-500 text-white",
};

const FILTER_OPTIONS: {
  label: string;
  tone: FollowUpTone;
  active: string;
  inactive: string;
}[] = [
    {
      label: "Suivi régulier",
      tone: "success",
      active: "bg-green-500 text-white border-green-500",
      inactive: "bg-green-50 text-green-700 border-green-200",
    },
    {
      label: "À surveiller",
      tone: "warning",
      active: "bg-orange-400 text-white border-orange-400",
      inactive: "bg-orange-50 text-orange-700 border-orange-200",
    },
    {
      label: "Suivi urgent",
      tone: "danger",
      active: "bg-red-500 text-white border-red-500",
      inactive: "bg-red-50 text-red-600 border-red-200",
    },
  ];

export default function AssistantePatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FollowUpTone | "all">("all");
  const [showFilter, setShowFilter] = useState(false);
  const [pendingTone, setPendingTone] = useState<FollowUpTone | "all">("all");

  useEffect(() => {
    const fetchPatients = async () => {
      try {
        setLoading(true);
        setApiError("");

        const user = JSON.parse(localStorage.getItem("user") || "{}");

        if (!user?.user_id) {
          throw new Error("Utilisateur non connecté.");
        }

        const assistantProfil = await assistantService.getProfil(user.user_id);

        if (!assistantProfil?.doctor_related_id) {
          throw new Error("Aucun médecin lié à cet assistant.");
        }

        const data = await patientService.getPatientsByDoctor(
          assistantProfil.doctor_related_id
        );

        const mappedPatients: Patient[] = data.map((p: any) => ({
          id: p.id,
          name: `${p.prenom ?? ""} ${p.nom ?? ""}`.trim() || "Patient",
          age: p.age ?? 0,
          dateNaissance: p.date_naissance ?? "Non renseignée",
          lastVisit: p.derniere_visite ?? "Non renseignée",
          telephone: p.numero_telephone ?? "Non renseigné",
          email: p.email ?? "Non renseigné",
          followUpStatus: p.statut ?? "Suivi régulier",
          followUpTone: p.statut === "Suivi urgent" ? "danger" : p.statut === "À surveiller" ? "warning" : "success",
        }));

        setPatients(mappedPatients);
      } catch (err: any) {
        setApiError(
          err?.response?.data?.detail ||
          err?.message ||
          "Erreur lors du chargement des patients."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchPatients();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return patients.filter((p) => {
      const matchQ =
        !q || p.name.toLowerCase().includes(q) || String(p.age).includes(q);
      const matchT = activeFilter === "all" || p.followUpTone === activeFilter;
      return matchQ && matchT;
    });
  }, [query, activeFilter, patients]);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <SidebarAssistante />
      <main className="ml-60 flex-1 p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navin-dark">
              Liste des patients
            </h1>
            <p className="text-slate-400 text-sm mt-0.5">
              Informations de contact et suivi administratif
            </p>
          </div>
          <NotificationPanel />
        </div>

        <div className="card-navin bg-navin-light border-0 mb-6">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Rechercher par nom..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="input-navin pl-9 text-sm bg-white"
              />
            </div>

            <div className="relative">
              <button
                onClick={() => {
                  setShowFilter(!showFilter);
                  setPendingTone(activeFilter);
                }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${showFilter || activeFilter !== "all"
                  ? "bg-navin-primary text-white"
                  : "bg-white text-slate-600 border border-slate-200"
                  }`}
              >
                <Filter size={14} /> Filtrer
              </button>

              {showFilter && (
                <div className="absolute top-12 left-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-5 w-64">
                  <div className="flex items-center justify-between mb-4">
                    <p className="font-bold text-navin-dark text-sm">
                      Filtrer par statut
                    </p>
                    <button onClick={() => setShowFilter(false)}>
                      <X size={16} className="text-slate-400" />
                    </button>
                  </div>
                  <div className="space-y-2 mb-4">
                    {FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.tone}
                        onClick={() => setPendingTone(opt.tone)}
                        className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${pendingTone === opt.tone ? opt.active : opt.inactive
                          }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      setActiveFilter(pendingTone);
                      setShowFilter(false);
                    }}
                    className="btn-navin w-full justify-center text-sm py-2.5"
                  >
                    Confirmer
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                setActiveFilter("all");
                setPendingTone("all");
              }}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${activeFilter === "all"
                ? "bg-navin-primary text-white"
                : "bg-white text-slate-600 border border-slate-200"
                }`}
            >
              All Status
            </button>

            <Link
              href="/assistant/patients/ajouter"
              className="btn-navin flex items-center gap-2 flex-shrink-0"
            >
              <UserPlus size={16} /> Ajouter un patient
            </Link>
          </div>
        </div>

        <div className="card-navin p-0 overflow-hidden">
          <div className="px-6 py-3 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-700">
              Patients{" "}
              <span className="text-slate-400 font-normal">
                ({loading ? "..." : filtered.length})
              </span>
            </h2>
          </div>

          {loading && (
            <div className="text-center py-12 text-slate-400 text-sm">
              Chargement des patients...
            </div>
          )}

          {!loading && apiError && (
            <div className="text-center py-12 text-red-500 text-sm">
              {apiError}
            </div>
          )}

          {!loading && !apiError && (
            <div className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <div className="w-10 h-10 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-bold text-navin-primary">
                        {p.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .slice(0, 2)}
                      </span>
                    </div>
                    
                    <div className="flex-1">
                      {/* ✅ Nom + Statut */}
                      <div className="flex items-center gap-3 mb-2">
                        <p className="text-sm font-bold text-slate-700">
                          {p.name}
                        </p>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full ${TONE_BADGE[p.followUpTone]}`}
                        >
                          {p.followUpStatus}
                        </span>
                      </div>
                      
                      {/* ✅ Date de naissance + Email + Téléphone (principales infos) */}
                      <div className="flex items-center gap-4 flex-wrap">
                        {p.dateNaissance && p.dateNaissance !== "Non renseignée" && (
                          <span className="flex items-center gap-1 text-xs text-slate-500">
                            <Calendar size={12} /> 
                            <span className="font-medium">Né(e) le :</span> {p.dateNaissance}
                          </span>
                        )}
                        
                        {p.email && p.email !== "Non renseigné" && (
                          <span className="flex items-center gap-1 text-xs text-slate-500">
                            <Mail size={12} /> 
                            <span className="font-medium">Email :</span> {p.email}
                          </span>
                        )}
                        
                        {p.telephone && p.telephone !== "Non renseigné" && (
                          <span className="flex items-center gap-1 text-xs text-slate-500">
                            <Phone size={12} />
                            <span className="font-medium">Tel :</span> {p.telephone}
                          </span>
                        )}
                      </div>
                      
                      {/* ✅ Infos supplémentaires (dernière visite) */}
                      <div className="flex items-center gap-4 mt-1">
                        {p.lastVisit && p.lastVisit !== "Non renseignée" && (
                          <span className="flex items-center gap-1 text-xs text-slate-400">
                            <Calendar size={11} /> Visite : {p.lastVisit}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/assistant/patients/${p.id}`}
                    className="flex items-center gap-1 text-navin-primary text-xs font-semibold hover:underline flex-shrink-0"
                  >
                    Voir <ChevronRight size={14} />
                  </Link>
                </div>
              ))}

              {filtered.length === 0 && (
                <div className="text-center py-12 text-slate-400 text-sm">
                  Aucun patient trouvé.
                </div>
              )}
            </div>
          )}
        </div>
      </main>
      <MessagesPanel />
    </div>
  );
}