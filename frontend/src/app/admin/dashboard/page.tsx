"use client";

import { useEffect, useState } from "react";
import {
  Stethoscope, Users, UserCheck, Clock,
  TrendingUp, AlertCircle, CheckCircle, XCircle, Loader2, ChevronDown,
} from "lucide-react";
import api from "@/lib/api";

type Stats = {
  total_docteurs: number;
  total_assistants: number;
  total_patients: number;
  docteurs_suspendus: number;
  docteurs_acceptes: number;
  docteurs_rejetes: number;
  top_docteurs: { id: string; nom: string; prenom: string; specialite: string; hopital: string; nb_patients: number }[];
};

function StatCardSimple({ label, value, icon: Icon, accent, bg }: {
  label: string; value: number; icon: any; accent: string; bg: string;
}) {
  return (
    <div className="card-navin flex items-center gap-4"
      style={{ borderLeft: `3px solid ${accent}`, borderRadius: "0 14px 14px 0" }}>
      <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: bg }}>
        <Icon size={20} style={{ color: accent }} />
      </div>
      <div>
        <p className="text-xs text-slate-400">{label}</p>
        <p className="text-2xl font-bold text-slate-800">{value}</p>
      </div>
    </div>
  );
}

function StatCardBar({ label, value, total, icon: Icon, accent, bg }: {
  label: string; value: number; total: number; icon: any; accent: string; bg: string;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="card-navin flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400">{label}</p>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: bg }}>
          <Icon size={14} style={{ color: accent }} />
        </div>
      </div>
      <p className="text-3xl font-bold text-slate-800">{value}</p>
      <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: accent }} />
      </div>
      <p className="text-xs text-slate-400">{pct}% des médecins</p>
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [showAllDoctors, setShowAllDoctors] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const fetchStats = (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      api.get("/admin/stats")
        .then((r) => {
          setStats(r.data);
          setLastUpdated(new Date());
        })
        .catch(() => { })
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        });
    };

    fetchStats();
    const interval = setInterval(() => fetchStats(true), 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return (
    <div className="flex justify-center items-center py-32">
      <Loader2 size={32} className="animate-spin text-navin-primary" />
    </div>
  );

  const today = new Date().toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  const todayFormatted = today.charAt(0).toUpperCase() + today.slice(1);

  const visibleDoctors = showAllDoctors
    ? stats?.top_docteurs
    : stats?.top_docteurs?.slice(0, 5);

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navin-dark">Tableau de bord</h1>
          <p className="text-sm text-slate-400 mt-0.5">Vue d&apos;ensemble de la plateforme NavinMed</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-xs text-slate-400 bg-white border border-slate-100 px-3 py-2 rounded-xl">
            {todayFormatted}
          </span>
          {lastUpdated && (
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className={`w-1.5 h-1.5 rounded-full ${refreshing ? "bg-amber-400 animate-pulse" : "bg-green-400"}`} />
              Mis à jour à {lastUpdated.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
          )}
        </div>
      </div>

      {/* Top stats */}
      <div className="grid grid-cols-1 gap-4">
        <StatCardSimple label="Médecins total" value={stats?.total_docteurs ?? 0} icon={Stethoscope} accent="#06B6D4" bg="#E0F9FF" />
      </div>

      {/* Bottom stats with progress bars */}
      <div className="grid grid-cols-3 gap-4">
        <StatCardBar label="En attente" value={stats?.docteurs_suspendus ?? 0} total={stats?.total_docteurs ?? 1} icon={Clock} accent="#F59E0B" bg="#FEF3C7" />
        <StatCardBar label="Comptes acceptés" value={stats?.docteurs_acceptes ?? 0} total={stats?.total_docteurs ?? 1} icon={CheckCircle} accent="#10B981" bg="#D1FAE5" />
        <StatCardBar label="Comptes rejetés" value={stats?.docteurs_rejetes ?? 0} total={stats?.total_docteurs ?? 1} icon={XCircle} accent="#EF4444" bg="#FEE2E2" />
      </div>

      {/* Top médecins */}
      <div className="card-navin">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <TrendingUp size={16} className="text-navin-primary" />
            <h2 className="font-bold text-sm text-navin-dark">Top médecins par nombre de patients</h2>
          </div>
          <button
            onClick={() => setShowAllDoctors(!showAllDoctors)}
            className="flex items-center gap-1 text-xs text-navin-primary hover:text-navin-secondary transition-colors font-medium">
            {showAllDoctors ? "Réduire" : "Voir tout"}
            <ChevronDown
              size={14}
              className={`transition-transform duration-300 ${showAllDoctors ? "rotate-180" : ""}`}
            />
          </button>
        </div>

        {(stats?.top_docteurs?.length ?? 0) === 0 ? (
          <p className="text-sm text-center py-8 text-slate-400">Aucune donnée disponible</p>
        ) : (
          <div>
            {visibleDoctors?.map((doc, i) => {
              const max = stats?.top_docteurs[0]?.nb_patients || 1;
              const pct = Math.round((doc.nb_patients / max) * 100);
              const rankColor = i === 0 ? "#F59E0B" : i === 1 ? "#94A3B8" : i === 2 ? "#CD7C2F" : "#06B6D4";
              return (
                <div key={doc.id}
                  className="flex items-center gap-4 py-3 border-b border-slate-100 last:border-0">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                    style={{ background: rankColor }}>
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-700 truncate">
                      Dr. {doc.prenom} {doc.nom}
                    </p>
                    <div className="flex items-center gap-2 my-1">
                      <div className="flex-1 h-1 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${pct}%`, background: rankColor }} />
                      </div>
                    </div>
                    <p className="text-xs text-slate-400 truncate">{doc.specialite} — {doc.hopital}</p>
                  </div>
                  <span className="text-xs font-semibold px-3 py-1 rounded-full flex-shrink-0"
                    style={{ background: "#E0F9FF", color: "#06B6D4" }}>
                    {doc.nb_patients} pts
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Alert */}
      {(stats?.docteurs_suspendus ?? 0) > 0 && (
        <div className="flex items-center gap-3 px-5 py-4 rounded-xl bg-amber-50 border border-amber-200">
          <AlertCircle size={16} className="text-amber-600 flex-shrink-0" />
          <p className="text-sm font-medium text-amber-800">
            {stats?.docteurs_suspendus} demande{(stats?.docteurs_suspendus ?? 0) > 1 ? "s" : ""} en attente de vérification.{" "}
            <a href="/admin/demandes" className="underline font-bold">Traiter maintenant →</a>
          </p>
        </div>
      )}

    </div>
  );
}