"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Briefcase,
  Droplet,
  AlertCircle,
  Pencil,
} from "lucide-react";
import api from "@/lib/api";

type Patient = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  numero_telephone: string;
  date_naissance: string;
  adresse: string;
  sexe: string;
  groupe_sanguin: string;
  antecedents: string;
  statut: string;
  age?: number;
};

export default function AssistantPatientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const patientId = params.id as string;

  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchPatient = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await api.get(`/patients/${patientId}`);
        const data = response.data;

        // Calculer l'âge si date_naissance existe
        const age = data.date_naissance
          ? new Date().getFullYear() - new Date(data.date_naissance).getFullYear()
          : undefined;

        setPatient({
          ...data,
          age,
        });
      } catch (err: any) {
        setError(
          err?.response?.data?.detail ||
          err?.message ||
          "Erreur lors du chargement du patient"
        );
      } finally {
        setLoading(false);
      }
    };

    if (patientId) {
      fetchPatient();
    }
  }, [patientId]);

  const display = (value: string | number | null | undefined): React.ReactNode => {
    if (value === null || value === undefined || value === "" || value === "string") {
      return <span className="text-slate-300 italic text-xs">Non renseigné</span>;
    }
    return value;
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <SidebarAssistante />
        <main className="ml-60 flex-1 p-8 flex items-center justify-center">
          <p className="text-slate-400">Chargement...</p>
        </main>
      </div>
    );
  }

  if (!patient || error) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <SidebarAssistante />
        <main className="ml-60 flex-1 p-8">
          <div className="flex items-center justify-between mb-4">
            <Link
              href="/assistant/patients"
              className="flex items-center gap-2 text-slate-500 hover:text-navin-primary transition-colors text-sm"
            >
              <ArrowLeft size={16} />
              Retour
            </Link>
            <NotificationPanel />
          </div>
          <div className="card-navin text-center text-red-500">
            <AlertCircle size={24} className="mx-auto mb-2" />
            {error || "Patient introuvable."}
          </div>
        </main>
      </div>
    );
  }

  const prenom = patient?.prenom || "—";
  const nom = patient?.nom || "—";

  return (
    <div className="flex min-h-screen bg-slate-50">
      <SidebarAssistante />
      <main className="ml-60 flex-1 p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Link
              href="/assistant/patients"
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
            >
              <ArrowLeft size={18} className="text-slate-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-navin-dark">
                {prenom} {nom}
              </h1>
              <p className="text-slate-400 text-sm mt-0.5">
                Consultation du dossier patient
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/assistant/patients/${patientId}/modifier`}
              className="btn-navin flex items-center gap-2 text-sm"
            >
              <Pencil size={15} /> Modifier
            </Link>
            <NotificationPanel />
          </div>
        </div>

        {/* Banner */}
        <div className="card-navin mb-6 bg-gradient-to-r from-navin-dark to-navin-primary text-white p-8">
          <div className="flex items-center gap-6">
            {/* Avatar */}
            <div className="w-24 h-24 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur border-2 border-white/30 flex-shrink-0">
              <User size={48} className="text-white/80" />
            </div>

            <div className="flex-1">
              <p className="text-white/60 text-sm font-medium uppercase tracking-widest mb-1">
                Patient
              </p>
              <h2 className="text-3xl font-bold text-white mb-1">
                {prenom} {nom}
              </h2>
              <div className="flex items-center gap-6 mt-3 text-white/80">
                {patient.age && (
                  <span className="text-sm">{patient.age} ans</span>
                )}
                {patient.sexe && patient.sexe !== "string" && (
                  <span className="text-sm">{patient.sexe}</span>
                )}
              </div>
            </div>

            {/* Stats */}
            <div className="flex gap-8">
              {[
                { label: "Statut", value: patient.statut || "—" },
                { label: "Groupe sanguin", value: patient.groupe_sanguin || "—" },
              ].map((s) => (
                <div key={s.label} className="text-center">
                  <p className="text-sm font-bold text-white">{s.value}</p>
                  <p className="text-white/60 text-xs mt-1">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Contact */}
          <div className="card-navin">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-1 h-5 rounded-full bg-navin-primary" />
              <h3 className="text-base font-semibold text-navin-dark">
                Informations de contact
              </h3>
            </div>
            <div className="space-y-4">
              {[
                { icon: Mail, label: "Email", value: display(patient.email) },
                { icon: Phone, label: "Téléphone", value: display(patient.numero_telephone) },
                { icon: MapPin, label: "Adresse", value: display(patient.adresse) },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-navin-light/50 transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-white shadow-sm flex items-center justify-center flex-shrink-0 border border-slate-100">
                    <item.icon size={15} className="text-navin-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400 font-medium">{item.label}</p>
                    <p className="text-sm text-navin-dark font-medium truncate">
                      {item.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Médical */}
          <div className="card-navin">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-1 h-5 rounded-full bg-navin-primary" />
              <h3 className="text-base font-semibold text-navin-dark">
                Informations médicales
              </h3>
            </div>
            <div className="space-y-4">
              {[
                { icon: Calendar, label: "Date de naissance", value: display(patient.date_naissance) },
                { icon: Briefcase, label: "Sexe", value: display(patient.sexe) },
                { icon: Droplet, label: "Groupe sanguin", value: display(patient.groupe_sanguin) },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-navin-light/50 transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-white shadow-sm flex items-center justify-center flex-shrink-0 border border-slate-100">
                    <item.icon size={15} className="text-navin-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400 font-medium">{item.label}</p>
                    <p className="text-sm text-navin-dark font-medium truncate">
                      {item.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Antécédents */}
        {patient.antecedents && patient.antecedents !== "string" && (
          <div className="card-navin mt-6">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-1 h-5 rounded-full bg-navin-primary" />
              <h3 className="text-base font-semibold text-navin-dark">
                Antécédents / Diagnostic
              </h3>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-sm text-navin-dark leading-relaxed whitespace-pre-wrap">
                {patient.antecedents}
              </p>
            </div>
          </div>
        )}
      </main>
      <MessagesPanel />
    </div>
  );
}