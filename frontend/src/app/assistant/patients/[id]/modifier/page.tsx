"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import { ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";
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
};

export default function ModifierPatientPage() {
  const params = useParams();
  const router = useRouter();
  const patientId = params.id as string;

  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    nom: "",
    prenom: "",
    email: "",
    numero_telephone: "",
    date_naissance: "",
    adresse: "",
    sexe: "",
    groupe_sanguin: "",
    antecedents: "",
    statut: "Suivi régulier",
  });

  // Charger les données du patient
  useEffect(() => {
    const fetchPatient = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await api.get(`/patients/${patientId}`);
        const data = response.data;
        setPatient(data);
        setForm({
          nom: data.nom || "",
          prenom: data.prenom || "",
          email: data.email || "",
          numero_telephone: data.numero_telephone || "",
          date_naissance: data.date_naissance || "",
          adresse: data.adresse || "",
          sexe: data.sexe || "",
          groupe_sanguin: data.groupe_sanguin || "",
          antecedents: data.antecedents || "",
          statut: data.statut || "Suivi régulier",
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

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!form.nom.trim() || !form.prenom.trim()) {
      setError("Nom et prénom sont obligatoires");
      return;
    }

    try {
      setSaving(true);
      setError("");
      
      await api.put(`/patients/${patientId}`, {
        nom: form.nom.trim(),
        prenom: form.prenom.trim(),
        email: form.email || null,
        numero_telephone: form.numero_telephone || null,
        date_naissance: form.date_naissance || null,
        adresse: form.adresse || null,
        sexe: form.sexe || null,
        groupe_sanguin: form.groupe_sanguin || null,
        antecedents: form.antecedents || null,
        statut: form.statut || "Suivi régulier",
      });

      setSuccess(true);
      setTimeout(() => {
        router.push("/assistant/patients");
      }, 2000);
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
        err?.message ||
        "Erreur lors de la sauvegarde"
      );
    } finally {
      setSaving(false);
    }
  };

  const inp = "input-navin text-sm w-full";
  const lbl = "label-navin";

  return (
    <div className="flex min-h-screen bg-slate-50">
      <SidebarAssistante />
      <main className="ml-60 flex-1 p-8">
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
                Modifier le patient
              </h1>
              <p className="text-slate-400 text-sm mt-0.5">
                {loading ? "Chargement..." : patient ? `${patient.prenom} ${patient.nom}` : ""}
              </p>
            </div>
          </div>
          <NotificationPanel />
        </div>

        {loading ? (
          <div className="card-navin p-8 text-center text-slate-400">
            <div className="animate-pulse">Chargement du patient...</div>
          </div>
        ) : (
          <div className="card-navin p-8 max-w-2xl">
            {/* Toast de succès */}
            {success && (
              <div className="mb-6 flex items-center gap-3 px-5 py-4 rounded-xl bg-green-50 border border-green-200 text-green-800">
                <CheckCircle2 size={20} className="text-green-500 flex-shrink-0" />
                <p className="text-sm font-medium">Patient modifié avec succès ! Redirection...</p>
              </div>
            )}

            {/* Erreur */}
            {error && (
              <div className="mb-6 flex items-center gap-3 px-5 py-4 rounded-xl bg-red-50 border border-red-200 text-red-800">
                <AlertCircle size={20} className="text-red-500 flex-shrink-0" />
                <p className="text-sm font-medium">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Prénom + Nom */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={lbl}>Prénom *</label>
                  <input
                    type="text"
                    name="prenom"
                    className={inp}
                    value={form.prenom}
                    onChange={handleChange}
                    placeholder="Prénom"
                  />
                </div>
                <div>
                  <label className={lbl}>Nom *</label>
                  <input
                    type="text"
                    name="nom"
                    className={inp}
                    value={form.nom}
                    onChange={handleChange}
                    placeholder="Nom"
                  />
                </div>
              </div>

              {/* Email + Téléphone */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={lbl}>Email</label>
                  <input
                    type="email"
                    name="email"
                    className={inp}
                    value={form.email}
                    onChange={handleChange}
                    placeholder="email@example.com"
                  />
                </div>
                <div>
                  <label className={lbl}>Téléphone</label>
                  <input
                    type="text"
                    name="numero_telephone"
                    className={inp}
                    value={form.numero_telephone}
                    onChange={handleChange}
                    placeholder="20123456789"
                  />
                </div>
              </div>

              {/* Date de naissance + Sexe */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={lbl}>Date de naissance</label>
                  <input
                    type="date"
                    name="date_naissance"
                    className={inp}
                    value={form.date_naissance}
                    onChange={handleChange}
                  />
                </div>
                <div>
                  <label className={lbl}>Sexe</label>
                  <select
                    name="sexe"
                    className="select-navin text-sm w-full"
                    value={form.sexe}
                    onChange={handleChange}
                  >
                    <option value="">Non précisé</option>
                    <option value="Homme">Homme</option>
                    <option value="Femme">Femme</option>
                  </select>
                </div>
              </div>

              {/* Groupe sanguin + Statut de suivi */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={lbl}>Groupe sanguin</label>
                  <select
                    name="groupe_sanguin"
                    className="select-navin text-sm w-full"
                    value={form.groupe_sanguin}
                    onChange={handleChange}
                  >
                    <option value="">Non précisé</option>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={lbl}>Statut de suivi</label>
                  <select
                    name="statut"
                    className="select-navin text-sm w-full"
                    value={form.statut}
                    onChange={handleChange}
                  >
                    <option value="Suivi régulier">Suivi régulier</option>
                    <option value="À surveiller">À surveiller</option>
                    <option value="Suivi urgent">Suivi urgent</option>
                    <option value="Nouveau patient">Nouveau patient</option>
                  </select>
                </div>
              </div>

              {/* Adresse */}
              <div>
                <label className={lbl}>Adresse</label>
                <input
                  type="text"
                  name="adresse"
                  className={inp}
                  value={form.adresse}
                  onChange={handleChange}
                  placeholder="Rue, Ville, CP"
                />
              </div>

              {/* Antécédents */}
              <div>
                <label className={lbl}>Antécédents / Diagnostic</label>
                <textarea
                  name="antecedents"
                  className="input-navin text-sm w-full resize-none"
                  rows={4}
                  value={form.antecedents}
                  onChange={handleChange}
                  placeholder="Antécédents médicaux, allergies, conditions chroniques..."
                />
              </div>

              {/* Boutons */}
              <div className="flex items-center gap-3 pt-4">
                <button
                  type="submit"
                  disabled={saving || success}
                  className="btn-navin flex items-center gap-2 text-sm px-6 py-2.5 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Sauvegarde...
                    </>
                  ) : success ? (
                    <>
                      <CheckCircle2 size={16} />
                      Enregistré !
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      Enregistrer les modifications
                    </>
                  )}
                </button>

                <Link
                  href="/assistant/patients"
                  className="btn-navin-outline text-sm px-6 py-2.5"
                >
                  Annuler
                </Link>
              </div>
            </form>
          </div>
        )}
      </main>
      <MessagesPanel />
    </div>
  );
}