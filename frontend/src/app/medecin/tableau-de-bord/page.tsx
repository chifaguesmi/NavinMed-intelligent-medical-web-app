"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import docteurService from "@/services/docteurService";
import { authService } from "@/services/auth.service";
import { formatHeure, todayISO, thisMonthISO } from "@/lib/dateUtils";
import {
  Users, Stethoscope, CalendarCheck, Plus, UserPlus,
  Clock, CheckCircle, AlertCircle, ChevronRight
} from "lucide-react";

type StatutConsult = "Terminée" | "En cours" | "En attente";

type DashboardRDV = {
  id?: string;
  patient?: string;
  nom?: string;
  patient_nom?: string;
  age?: number;
  patient_age?: string;
  heure?: string;
  date_heure?: string;
  motif?: string;
  statut?: string;
};

type DashboardConsultation = {
  id?: string;
  patient?: string;
  nom?: string;
  patient_nom?: string;
  age?: number;
  patient_age?: string;
  date?: string;
  date_consultation?: string;
  motif?: string;
  statut?: string;
};

const QUICK_ACTIONS = [
  { label: "Nouvelle consultation", icon: Plus,     href: "/medecin/nouvelleconsultation", color: "btn-navin"         },
  { label: "Nouveau patient",       icon: UserPlus, href: "/medecin/patients/ajouter",     color: "btn-navin-outline" },
];

const normalizeStatutRDV = (s?: string): "Confirmé" | "En attente" | "Annulé" => {
  if (s === "CONFIRME" || s === "Confirmé") return "Confirmé";
  if (s === "ANNULE"   || s === "Annulé")   return "Annulé";
  return "En attente";
};

const normalizeStatutConsult = (s?: string): StatutConsult => {
  if (s === "Terminée") return "Terminée";
  if (s === "En cours") return "En cours";
  return "En attente";
};

const STATUT_RDV_STYLES: Record<string, string> = {
  "Confirmé":   "bg-green-50 text-green-700 border border-green-200",
  "En attente": "bg-orange-50 text-orange-700 border border-orange-200",
  "Annulé":     "bg-red-50 text-red-600 border border-red-200",
};

const STATUT_CONSULT_STYLES: Record<string, string> = {
  "Terminée":   "bg-green-50 text-green-700 border border-green-200",
  "En cours":   "bg-orange-50 text-orange-700 border border-orange-200",
  "En attente": "bg-blue-50 text-blue-700 border border-blue-200",
};

const STATUT_RDV_ICONS: Record<string, React.ReactNode> = {
  "Confirmé":   <CheckCircle size={12} className="text-green-600" />,
  "En attente": <Clock       size={12} className="text-orange-500" />,
  "Annulé":     <AlertCircle size={12} className="text-red-500"   />,
};

export default function TableauDeBordPage() {
  const [patientCount,        setPatientCount]        = useState(0);
  const [consultationCount,   setConsultationCount]   = useState(0);
  const [rdvCount,            setRdvCount]            = useState(0);
  const [upcomingRDV,         setUpcomingRDV]         = useState<DashboardRDV[]>([]);
  const [recentConsultations, setRecentConsultations] = useState<DashboardConsultation[]>([]);

  useEffect(() => {
    const loadData = async () => {
      const user = authService.getCurrentUser();
      const docteurId = user?.user_id || user?.id;
      if (!docteurId) return;

      const todayDate = todayISO();
      const thisMonth = thisMonthISO();

      try {
        const [patientsData, consultationsData, rdvData] = await Promise.all([
          docteurService.getPatients(docteurId).catch(() => null),
          docteurService.getConsultations(docteurId).catch(() => null),
          docteurService.getRendezVous(docteurId).catch(() => null),
        ]);

        // ── Patients ──────────────────────────────────────────────────────────
        const patients = Array.isArray(patientsData)
          ? patientsData
          : patientsData?.items || [];
        setPatientCount(patientsData?.total || patients.length);

        // ── Consultations ─────────────────────────────────────────────────────
        const consultations = Array.isArray(consultationsData)
          ? consultationsData
          : consultationsData?.items || [];

        // Compteur : consultations du mois en cours
        const consultMois = consultations.filter((c: DashboardConsultation) => {
          if (!c.date_consultation) return false;
          return c.date_consultation.slice(0, 7) === thisMonth;
        });
        setConsultationCount(consultMois.length);

        // Liste : consultations d'aujourd'hui seulement
        const consultAujourdhui = consultations.filter((c: DashboardConsultation) => {
          if (!c.date_consultation) return false;
          const dateLocal = new Date(c.date_consultation)
            .toLocaleDateString("en-CA", {
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            });
          return dateLocal === todayDate;
        });
        setRecentConsultations(consultAujourdhui.slice(0, 4));

        // ── Rendez-vous ───────────────────────────────────────────────────────
        const rdvs = Array.isArray(rdvData)
          ? rdvData
          : rdvData?.items || [];

        // Filtrer uniquement les RDV d'aujourd'hui
        const rdvAujourdhui = rdvs.filter((r: DashboardRDV) => {
          if (!r.date_heure) return false;
          const dateLocal = new Date(r.date_heure)
            .toLocaleDateString("en-CA", {
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            });
          return dateLocal === todayDate;
        });
        setRdvCount(rdvAujourdhui.length);
        setUpcomingRDV(rdvAujourdhui.slice(0, 6));

      } catch (err) {
        console.error("Dashboard load error:", err);
      }
    };
    loadData();
  }, []);

  const today = new Date().toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  const todayFormatted = today.charAt(0).toUpperCase() + today.slice(1);

  const computedStats = [
    {
      label: "Patients total",
      value: patientCount,
      icon: Users,
      color: "text-navin-primary",
      bg: "bg-navin-light",
      border: "border-l-navin-primary",
    },
    {
      label: "Consultations ce mois",
      value: consultationCount,
      icon: Stethoscope,
      color: "text-orange-500",
      bg: "bg-orange-50",
      border: "border-l-orange-400",
    },
    {
      label: "RDV aujourd'hui",
      value: rdvCount,
      icon: CalendarCheck,
      color: "text-green-600",
      bg: "bg-green-50",
      border: "border-l-green-500",
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />

      <main className="ml-60 flex-1 p-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navin-dark">Tableau de bord</h1>
            <p className="text-slate-400 text-sm mt-0.5">{todayFormatted}</p>
          </div>
          <NotificationPanel />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          {computedStats.map((s) => (
            <div key={s.label} className={`card-navin flex items-center gap-4 border-l-4 ${s.border}`}>
              <div className={`w-11 h-11 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
                <s.icon size={20} className={s.color} />
              </div>
              <div>
                <p className="text-xs text-slate-400">{s.label}</p>
                <p className="text-2xl font-bold text-slate-800">{s.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-3 mb-6">
          {QUICK_ACTIONS.map((action) => (
            <Link key={action.label} href={action.href}
              className={`${action.color} flex items-center gap-2`}>
              <action.icon size={16} />
              {action.label}
            </Link>
          ))}
        </div>

        {/* Two columns */}
        <div className="grid grid-cols-2 gap-6">

          {/* RDV aujourd'hui */}
          <div className="card-navin p-0 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="font-bold text-navin-dark text-sm">RDV d&apos;aujourd&apos;hui</h2>
              <Link href="/medecin/rendez-vous"
                className="text-xs text-navin-primary hover:underline flex items-center gap-1">
                Voir tout <ChevronRight size={12} />
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {upcomingRDV.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-slate-300">
                  <CalendarCheck size={24} className="mb-2" />
                  <p className="text-sm text-slate-400">Aucun rendez-vous aujourd&apos;hui</p>
                </div>
              ) : (
                upcomingRDV.map((rdv, i) => {
                  const nom    = rdv.patient_nom || rdv.patient || rdv.nom || "?";
                  const statut = normalizeStatutRDV(rdv.statut);
                  const heure  = formatHeure(rdv.date_heure) || rdv.heure || "--";
                  const age    = rdv.age || (rdv.patient_age ? parseInt(rdv.patient_age) : null);

                  return (
                    <div key={i}
                      className="flex items-center justify-between px-6 py-3 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-navin-primary">
                            {nom.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-700">
                            {nom}
                            {age && <span className="text-slate-400 font-normal ml-1">({age} ans)</span>}
                          </p>
                          <p className="text-xs text-slate-400">{rdv.motif}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">
                          {heure}
                        </span>
                        <span className={`text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1 ${STATUT_RDV_STYLES[statut]}`}>
                          {STATUT_RDV_ICONS[statut]}
                          {statut}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Consultations aujourd'hui */}
          <div className="card-navin p-0 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="font-bold text-navin-dark text-sm">Consultations d&apos;aujourd&apos;hui</h2>
              <Link href="/medecin/consultations"
                className="text-xs text-navin-primary hover:underline flex items-center gap-1">
                Voir tout <ChevronRight size={12} />
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {recentConsultations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-slate-300">
                  <Stethoscope size={24} className="mb-2" />
                  <p className="text-sm text-slate-400">Aucune consultation aujourd&apos;hui</p>
                </div>
              ) : (
                recentConsultations.map((c, i) => {
                  const nom    = c.patient_nom || c.patient || c.nom || "?";
                  const statut = normalizeStatutConsult(c.statut);
                  const age    = c.age || (c.patient_age ? parseInt(c.patient_age) : null);
                  const heure  = formatHeure(c.date_consultation) || c.date || "--";

                  return (
                    <div key={i}
                      className="flex items-center justify-between px-6 py-3 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-navin-primary">
                            {nom.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-700">
                            {nom}
                            {age && <span className="text-slate-400 font-normal ml-1">({age} ans)</span>}
                          </p>
                          <p className="text-xs text-slate-400">{c.motif}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-xs text-slate-400">{heure}</span>
                        <span className={`text-xs font-medium px-2 py-1 rounded-lg border ${STATUT_CONSULT_STYLES[statut]}`}>
                          {statut}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>
      </main>

      <MessagesPanel />
    </div>
  );
}