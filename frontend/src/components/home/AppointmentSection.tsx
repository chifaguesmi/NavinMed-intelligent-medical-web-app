"use client";

import { useState, useEffect } from "react";
import {
  LogIn, UserPlus, BarChart2, ShieldCheck, Calendar,
  User, Phone, Mail, Stethoscope, CheckCircle, XCircle,
  Loader2, Clock, Baby, MapPin, Search, ArrowRight, ArrowLeft,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import CustomDatePicker from "@/components/ui/CustomDatePicker";

type ToastType = "success" | "error" | null;

type Doctor = {
  id: string;
  nom: string;
  prenom: string;
  specialite: string;
  hopital: string;
  ordre?: string;
};

type Creneau = { heure: string; disponible: boolean };

const pad = (n: number) => String(n).padStart(2, "0");

const GOUVERNORATS_TUNISIE = [
  "Ariana", "Béja", "Ben Arous", "Bizerte", "Gabès", "Gafsa",
  "Jendouba", "Kairouan", "Kasserine", "Kébili", "Le Kef", "Mahdia",
  "La Manouba", "Médenine", "Monastir", "Nabeul", "Sfax", "Sidi Bouzid",
  "Siliana", "Sousse", "Tataouine", "Tozeur", "Tunis", "Zaghouan",
];

const TN_PHONE_REGEX = /^[234579]\d{7}$/;
const isValidTNPhone = (phone: string) => TN_PHONE_REGEX.test(phone.replace(/\s/g, ""));
const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

export default function AppointmentSection() {
  const router = useRouter();

  // ── Étape (1 = patient, 2 = médecin) ──────────────────────────────────────
  const [step, setStep] = useState<1 | 2>(1);

  // ── État médecin / créneaux ────────────────────────────────────────────────
  const [selectedSpecialite, setSelectedSpecialite] = useState("");
  const [selectedGouvernorat, setSelectedGouvernorat] = useState("");
  const [selectedDocteurId, setSelectedDocteurId] = useState("");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [filteredDoctors, setFilteredDoctors] = useState<Doctor[]>([]);
  const [doctorSearch, setDoctorSearch] = useState("");
  const [availableSpecialites, setAvailableSpecialites] = useState<string[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [dateNaissance, setDateNaissance] = useState<Date | null>(null);
  const [creneaux, setCreneaux] = useState<Creneau[]>([]);
  const [selectedHeure, setSelectedHeure] = useState("");
  const [loadingCreneaux, setLoadingCreneaux] = useState(false);

  const [form, setForm] = useState({ nom: "", telephone: "", email: "", motif: "" });

  const [errors, setErrors] = useState({
    nom: "", email: "", telephone: "", date_naissance: "",
  });

  const [toast, setToast] = useState<{ type: ToastType; message: string }>({
    type: null, message: "",
  });

  // ── URL params ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const specialite = params.get("specialite");
    const docteurId = params.get("docteurId");
    if (specialite) setSelectedSpecialite(specialite);
    if (docteurId) setSelectedDocteurId(docteurId);
  }, []);

  // ── Fetch spécialités ──────────────────────────────────────────────────────
  useEffect(() => {
    const fetchSpecialites = async () => {
      try {
        const response = await api.get("/docteurs");
        const specialites = [...new Set(
          response.data.map((d: Doctor) => d.specialite).filter(Boolean)
        )] as string[];
        setAvailableSpecialites(specialites.sort());
      } catch { setAvailableSpecialites([]); }
    };
    fetchSpecialites();
  }, []);

  // ── Fetch doctors quand spécialité change ──────────────────────────────────
  useEffect(() => {
    if (!selectedSpecialite) {
      setDoctors([]); setFilteredDoctors([]);
      setSelectedDocteurId(""); setSelectedGouvernorat(""); setDoctorSearch("");
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const docteurIdFromUrl = params.get("docteurId");
    const fetchDoctors = async () => {
      setLoadingDocs(true);
      try {
        const response = await api.get("/docteurs");
        const filtered = response.data.filter((d: Doctor) => d.specialite === selectedSpecialite);
        setDoctors(filtered);
        setFilteredDoctors(filtered);
        setSelectedDocteurId(docteurIdFromUrl ?? "");
        const gouvernoratSaved = localStorage.getItem("rdv_gouvernorat");
        if (gouvernoratSaved) {
          const g = gouvernoratSaved.charAt(0).toUpperCase() + gouvernoratSaved.slice(1).toLowerCase();
          setSelectedGouvernorat(g);
          localStorage.removeItem("rdv_gouvernorat");
        } else { setSelectedGouvernorat(""); }
        setDoctorSearch(""); setSelectedDate(null); setCreneaux([]); setSelectedHeure("");
      } catch { setDoctors([]); setFilteredDoctors([]); }
      finally { setLoadingDocs(false); }
    };
    fetchDoctors();
  }, [selectedSpecialite]);

  // ── Filtrer médecins ───────────────────────────────────────────────────────
  useEffect(() => {
    let result = [...doctors];
    if (selectedGouvernorat) {
      result = result.filter((d) =>
        d.ordre?.toLowerCase() === selectedGouvernorat.toLowerCase() ||
        d.hopital?.toLowerCase().includes(selectedGouvernorat.toLowerCase())
      );
    }
    if (doctorSearch.trim()) {
      const query = doctorSearch.trim().toLowerCase();
      result = result.filter((d) =>
        `${d.prenom} ${d.nom}`.toLowerCase().includes(query) ||
        `${d.nom} ${d.prenom}`.toLowerCase().includes(query) ||
        d.hopital?.toLowerCase().includes(query)
      );
    }
    setFilteredDoctors(result);
    if (selectedDocteurId && !result.find((d) => d.id === selectedDocteurId)) {
      setSelectedDocteurId(""); setSelectedDate(null); setCreneaux([]); setSelectedHeure("");
    }
  }, [selectedGouvernorat, doctorSearch, doctors]);

  // ── Fetch créneaux ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!selectedDocteurId || !selectedDate) { setCreneaux([]); setSelectedHeure(""); return; }
    const fetchCreneaux = async () => {
      setLoadingCreneaux(true);
      try {
        const dateStr = `${selectedDate.getFullYear()}-${pad(selectedDate.getMonth() + 1)}-${pad(selectedDate.getDate())}`;
        const response = await api.get(`/disponibilites/docteur/${selectedDocteurId}/creneaux`, {
          params: { date_rdv: dateStr },
        });
        setCreneaux(response.data); setSelectedHeure("");
      } catch { setCreneaux([]); }
      finally { setLoadingCreneaux(false); }
    };
    fetchCreneaux();
  }, [selectedDocteurId, selectedDate]);

  const showToast = (type: ToastType, message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast({ type: null, message: "" }), 4000);
  };

  const handleChange = (name: string, value: string) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    let error = "";
    if (name === "nom" && value.trim().length < 2)
      error = "Le nom doit contenir au moins 2 caractères.";
    if (name === "email" && value.trim() && !isValidEmail(value))
      error = "Format email invalide (ex: nom@domaine.com).";
    setErrors((prev) => ({ ...prev, [name]: error }));
  };

  // ── Validation Étape 1 avant de passer à l'étape 2 ───────────────────────
  const handleNext = () => {
    if (!form.nom.trim()) { showToast("error", "Veuillez entrer votre nom complet."); return; }
    if (form.nom.trim().length < 2) { showToast("error", "Le nom doit contenir au moins 2 caractères."); return; }
    if (!dateNaissance) { showToast("error", "Veuillez entrer votre date de naissance."); return; }
    if (!form.telephone.trim()) { showToast("error", "Veuillez entrer votre téléphone."); return; }
    if (!isValidTNPhone(form.telephone)) {
      showToast("error", "Numéro tunisien invalide : 8 chiffres, commence par 2, 3, 4, 5, 7 ou 9.");
      return;
    }
    const cleanEmail = form.email.trim();
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      showToast("error", "Format email invalide."); return;
    }
    setStep(2);
    document.getElementById("appointment")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!selectedSpecialite) { showToast("error", "Veuillez choisir une spécialité."); return; }
    if (!selectedDocteurId) { showToast("error", "Veuillez choisir un médecin."); return; }
    if (!selectedDate) { showToast("error", "Veuillez choisir une date."); return; }
    if (!selectedHeure) { showToast("error", "Veuillez choisir un créneau horaire."); return; }

    setSubmitting(true);
    try {
      const cleanEmail = form.email.trim();
      const [h, m] = selectedHeure.split(":").map(Number);
      const date_heure = `${selectedDate.getFullYear()}-${pad(selectedDate.getMonth() + 1)}-${pad(selectedDate.getDate())}T${pad(h)}:${pad(m)}:00`;
      const fullPhone = `+216${form.telephone.replace(/\s/g, "")}`;
      const dn = dateNaissance!;
      const dateNaissanceStr = `${dn.getFullYear()}-${pad(dn.getMonth() + 1)}-${pad(dn.getDate())}`;

      const response = await api.post("/rendez-vous/patient/demande/", {
        docteur_id: selectedDocteurId,
        patient_nom: form.nom.trim(),
        patient_telephone: fullPhone,
        patient_email: cleanEmail || null,
        patient_date_naissance: dateNaissanceStr,
        motif: form.motif.trim() || "Consultation",
        date_heure,
        statut: "EN_ATTENTE",
      });

      localStorage.setItem("last_appointment", JSON.stringify({
        id: response.data.id,
        patient_nom: form.nom.trim(),
        patient_telephone: fullPhone,
        patient_email: cleanEmail || null,
        patient_date_naissance: dateNaissanceStr,
        motif: form.motif.trim() || "Consultation",
        date_heure,
        statut: response.data?.statut || "EN_ATTENTE",
        docteur: doctors.find(d => d.id === selectedDocteurId) || null,
      }));

      router.push("/confirmation");
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      showToast("error", typeof detail === "string" ? detail : "Une erreur est survenue.");
    } finally { setSubmitting(false); }
  };

  // ── Barre de progression ───────────────────────────────────────────────────
  const StepIndicator = () => (
    <div className="flex items-center gap-3 mb-6">
      {/* Étape 1 */}
      <div className="flex items-center gap-2">
        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${step === 1 ? "bg-navin-primary text-white" : "bg-green-500 text-white"}`}>
          {step === 2 ? <CheckCircle size={14} /> : "1"}
        </div>
        <span className={`text-xs font-medium hidden sm:block ${step === 1 ? "text-navin-primary" : "text-green-600"}`}>
          Vos coordonnées
        </span>
      </div>

      {/* Trait */}
      <div className="flex-1 h-0.5 bg-slate-200 rounded-full overflow-hidden max-w-[60px]">
        <div className={`h-full bg-navin-primary transition-all duration-500 ${step === 2 ? "w-full" : "w-0"}`} />
      </div>

      {/* Étape 2 */}
      <div className="flex items-center gap-2">
        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${step === 2 ? "bg-navin-primary text-white" : "bg-slate-200 text-slate-400"}`}>
          2
        </div>
        <span className={`text-xs font-medium hidden sm:block ${step === 2 ? "text-navin-primary" : "text-slate-400"}`}>
          Choix du médecin
        </span>
      </div>
    </div>
  );

  return (
    <section id="appointment" className="bg-slate-50 py-20">
      <div className="container mx-auto px-6">

        {/* Toast */}
        {toast.type && (
          <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border transition-all duration-300 ${toast.type === "success"
            ? "bg-green-50 border-green-200 text-green-800"
            : "bg-red-50 border-red-200 text-red-800"
            }`}>
            {toast.type === "success"
              ? <CheckCircle size={20} className="text-green-500 flex-shrink-0" />
              : <XCircle size={20} className="text-red-500 flex-shrink-0" />}
            <p className="text-sm font-medium">{toast.message}</p>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-12">

          {/* ── LEFT — Formulaire multi-étapes ── */}
          <div>
            <div className="mb-6">
              <span className="px-4 py-1.5 rounded-full text-sm font-medium bg-navin-light text-navin-primary font-semibold">
                Espace Patient
              </span>
            </div>

            <div className="card-navin">
              <h3 className="text-xl font-semibold text-slate-800 mb-2 flex items-center gap-2">
                <Calendar size={20} className="text-navin-primary" />
                Prendre rendez-vous
              </h3>

              <StepIndicator />

              {/* ════════════════════════════════════════════
                  ÉTAPE 1 — Coordonnées du patient
              ════════════════════════════════════════════ */}
              {step === 1 && (
                <div className="space-y-4 animate-in fade-in slide-in-from-left-4 duration-300">

                  {/* Nom & Date de naissance */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="label-navin">Nom complet</label>
                      <div className="relative">
                        <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Jean Dupont"
                          value={form.nom}
                          onChange={(e) => handleChange("nom", e.target.value)}
                          className={`input-navin pl-8 ${errors.nom ? "border-red-400" : ""}`}
                        />
                      </div>
                      {errors.nom && <p className="text-red-500 text-xs mt-1">{errors.nom}</p>}
                    </div>

                    <div>
                      <label className="label-navin flex items-center gap-1">
                        <Baby size={13} className="text-slate-400" /> Date de naissance
                      </label>
                      <CustomDatePicker
                        value={dateNaissance}
                        onChange={(date) => {
                          setDateNaissance(date);
                          setErrors((prev) => ({ ...prev, date_naissance: date ? "" : "Requis" }));
                        }}
                        disablePast={false}
                        disableFuture={true}
                      />
                      {errors.date_naissance && (
                        <p className="text-red-500 text-xs mt-1">{errors.date_naissance}</p>
                      )}
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <label className="label-navin">
                      Email <span className="text-slate-400 font-normal text-xs">(optionnel)</span>
                    </label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        placeholder="jean.dupont@email.com"
                        value={form.email}
                        onChange={(e) => handleChange("email", e.target.value)}
                        className={`input-navin pl-8 ${errors.email ? "border-red-400" : ""}`}
                      />
                    </div>
                    {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
                    {!errors.email && (
                      <p className="text-slate-400 text-xs mt-1">
                        Sans email, la confirmation sera envoyée uniquement par SMS.
                      </p>
                    )}
                  </div>

                  {/* Téléphone */}
                  <div>
                    <label className="label-navin">Téléphone</label>
                    <div className="flex gap-2 items-start">
                      <div className="input-navin flex items-center gap-2 flex-shrink-0 w-24 cursor-default select-none bg-slate-50">
                        <span className="text-lg">🇹🇳</span>
                        <span className="text-slate-600 text-xs font-medium">+216</span>
                      </div>
                      <div className="relative flex-1">
                        <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="XX XXX XXX"
                          value={form.telephone}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, "").slice(0, 8);
                            setForm((prev) => ({ ...prev, telephone: val }));
                            setErrors((prev) => ({
                              ...prev,
                              telephone:
                                val.length > 0 && val.length < 8
                                  ? "8 chiffres requis"
                                  : val.length === 8 && !TN_PHONE_REGEX.test(val)
                                    ? "Commence par 2, 3, 4, 5, 7 ou 9"
                                    : "",
                            }));
                          }}
                          className={`input-navin pl-8 w-full ${errors.telephone ? "border-red-400" : ""}`}
                        />
                      </div>
                    </div>
                    {errors.telephone && (
                      <p className="text-red-500 text-xs mt-1">{errors.telephone}</p>
                    )}
                    <p className="text-slate-400 text-xs mt-1">
                      🇹🇳 +216 — 8 chiffres (mobile: 2x, 3x, 4x, 5x, 7x, 9x · fixe: 7x)
                    </p>
                  </div>

                  {/* Motif */}
                  <div>
                    <label className="label-navin">
                      Motif de consultation{" "}
                      <span className="text-slate-400 font-normal text-xs">(optionnel)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Consultation générale, suivi..."
                      value={form.motif}
                      onChange={(e) => setForm({ ...form, motif: e.target.value })}
                      className="input-navin"
                    />
                  </div>

                  {/* Bouton Suivant */}
                  <button
                    onClick={handleNext}
                    className="btn-navin w-full justify-center gap-2 flex items-center"
                  >
                    Suivant <ArrowRight size={16} />
                  </button>
                </div>
              )}

              {/* ════════════════════════════════════════════
                  ÉTAPE 2 — Choix du médecin
              ════════════════════════════════════════════ */}
              {step === 2 && (
                <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">

                  {/* Récapitulatif patient */}
                  <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-navin-light border border-navin-primary/10">
                    <User size={15} className="text-navin-primary flex-shrink-0" />
                    <div className="text-sm">
                      <span className="font-semibold text-slate-700">{form.nom}</span>
                      <span className="text-slate-400 mx-2">·</span>
                      <span className="text-slate-500">+216 {form.telephone}</span>
                    </div>
                    <button
                      onClick={() => setStep(1)}
                      className="ml-auto text-navin-primary text-xs font-medium hover:underline"
                    >
                      Modifier
                    </button>
                  </div>

                  {/* Spécialité & Gouvernorat */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="label-navin">Spécialité</label>
                      <div className="relative">
                        <Stethoscope size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <select
                          className="select-navin pl-8"
                          value={selectedSpecialite}
                          onChange={(e) => setSelectedSpecialite(e.target.value)}
                        >
                          <option value="">Choisir une spécialité</option>
                          {availableSpecialites.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className={`label-navin ${!selectedSpecialite ? "text-slate-300" : ""}`}>
                        Gouvernorat
                      </label>
                      <div className="relative">
                        <MapPin size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${!selectedSpecialite ? "text-slate-200" : "text-slate-400"}`} />
                        <select
                          className={`select-navin pl-8 ${!selectedSpecialite ? "bg-slate-50 text-slate-300 cursor-not-allowed border-slate-200" : ""}`}
                          disabled={!selectedSpecialite}
                          value={selectedGouvernorat}
                          onChange={(e) => {
                            setSelectedGouvernorat(e.target.value);
                            setSelectedDocteurId(""); setSelectedDate(null);
                            setCreneaux([]); setSelectedHeure("");
                          }}
                        >
                          <option value="">Tous les gouvernorats</option>
                          {GOUVERNORATS_TUNISIE.map((g) => (
                            <option key={g} value={g}>{g}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Recherche + Sélection médecin */}
                  <div>
                    <label className={`label-navin ${!selectedSpecialite ? "text-slate-300" : ""}`}>
                      Médecin
                    </label>

                    {selectedSpecialite && (
                      <div className="relative mb-2">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Rechercher par nom ou hôpital..."
                          value={doctorSearch}
                          onChange={(e) => {
                            setDoctorSearch(e.target.value);
                            setSelectedDocteurId(""); setSelectedDate(null);
                            setCreneaux([]); setSelectedHeure("");
                          }}
                          className="input-navin pl-8 w-full"
                        />
                      </div>
                    )}

                    <div className="relative">
                      <User size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${!selectedSpecialite ? "text-slate-200" : "text-slate-400"}`} />
                      {loadingDocs ? (
                        <div className="input-navin pl-8 flex items-center gap-2 text-slate-400 text-sm">
                          <Loader2 size={14} className="animate-spin" /> Chargement...
                        </div>
                      ) : (
                        <select
                          className={`select-navin pl-8 ${!selectedSpecialite ? "bg-slate-50 text-slate-300 cursor-not-allowed border-slate-200" : ""}`}
                          disabled={!selectedSpecialite}
                          value={selectedDocteurId}
                          onChange={(e) => {
                            setSelectedDocteurId(e.target.value);
                            setSelectedDate(null); setCreneaux([]); setSelectedHeure("");
                          }}
                        >
                          {!selectedSpecialite ? (
                            <option>Choisir une spécialité d&apos;abord</option>
                          ) : filteredDoctors.length === 0 ? (
                            <option value="">Aucun médecin trouvé</option>
                          ) : (
                            <>
                              <option value="">Choisir un médecin</option>
                              {filteredDoctors.map((doc) => (
                                <option key={doc.id} value={doc.id}>
                                  Dr. {doc.prenom} {doc.nom} — {doc.hopital}
                                  {doc.ordre ? ` (${doc.ordre})` : ""}
                                </option>
                              ))}
                            </>
                          )}
                        </select>
                      )}
                    </div>

                    {selectedSpecialite && !loadingDocs && (
                      <p className="text-slate-400 text-xs mt-1">
                        {filteredDoctors.length} médecin{filteredDoctors.length !== 1 ? "s" : ""} trouvé{filteredDoctors.length !== 1 ? "s" : ""}
                        {selectedGouvernorat ? ` à ${selectedGouvernorat}` : ""}
                        {doctorSearch ? ` · "${doctorSearch}"` : ""}
                      </p>
                    )}
                  </div>

                  {/* Date RDV */}
                  {selectedDocteurId && (
                    <div>
                      <label className="label-navin">Date souhaitée</label>
                      <CustomDatePicker
                        value={selectedDate}
                        onChange={(date) => { setSelectedDate(date); setSelectedHeure(""); }}
                        disablePast={true}
                        disableFuture={false}
                      />
                    </div>
                  )}

                  {/* Créneaux horaires */}
                  {selectedDate && selectedDocteurId && (
                    <div>
                      <label className="label-navin flex items-center gap-2">
                        <Clock size={14} className="text-navin-primary" />
                        Créneau horaire
                      </label>
                      {loadingCreneaux ? (
                        <div className="flex items-center gap-2 text-slate-400 text-sm py-3">
                          <Loader2 size={14} className="animate-spin" /> Chargement des créneaux...
                        </div>
                      ) : creneaux.length === 0 ? (
                        <div className="px-4 py-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 text-sm">
                          Aucun créneau disponible pour cette date. Veuillez choisir une autre date.
                        </div>
                      ) : (
                        <div className="grid grid-cols-4 gap-2">
                          {creneaux.map((c) => {
                            // Vérifier si le créneau est passé (uniquement si la date = aujourd'hui)
                            const now = new Date();
                            const isToday = selectedDate
                              ? selectedDate.getFullYear() === now.getFullYear() &&
                              selectedDate.getMonth() === now.getMonth() &&
                              selectedDate.getDate() === now.getDate()
                              : false;
                            const isPast = isToday && (() => {
                              const [h, m] = c.heure.split(":").map(Number);
                              const slotMinutes = h * 60 + m;
                              const nowMinutes = now.getHours() * 60 + now.getMinutes();
                              return slotMinutes <= nowMinutes;
                            })();
                            const isDisabled = !c.disponible || isPast;

                            return (
                              <button
                                key={c.heure}
                                type="button"
                                disabled={isDisabled}
                                onClick={() => !isDisabled && setSelectedHeure(c.heure)}
                                title={isPast ? "Créneau déjà passé" : undefined}
                                className={`py-2 px-3 rounded-xl text-sm font-medium transition-all border ${isDisabled
                                  ? "bg-slate-100 text-slate-300 cursor-not-allowed border-slate-200 line-through"
                                  : selectedHeure === c.heure
                                    ? "bg-navin-primary text-white border-navin-primary shadow-md"
                                    : "bg-white text-slate-600 border-slate-200 hover:border-navin-primary hover:text-navin-primary"
                                  }`}
                              >
                                {c.heure}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Boutons Retour + Confirmer */}
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={() => setStep(1)}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 transition-colors"
                    >
                      <ArrowLeft size={15} /> Retour
                    </button>
                    <button
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="btn-navin flex-1 justify-center gap-2 flex items-center"
                    >
                      {submitting
                        ? <><Loader2 size={16} className="animate-spin" /> Envoi en cours...</>
                        : <>Confirmer le rendez-vous <ArrowRight size={16} /></>}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT — Espace Professionnel ── */}
          <div className="card-navin flex flex-col">
            <h3 className="text-2xl font-bold text-slate-800 mb-2">Espace Professionnel</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              Vous êtes praticien ou assistant médical ? Gérez votre patientèle et vos
              consultations avec nos outils intelligents basés sur l&apos;IA.
            </p>

            <Link href="/sign-in" className="flex items-center gap-4 p-4 rounded-xl border border-slate-100 hover:bg-slate-50 transition-colors w-full mb-3">
              <div className="w-10 h-10 rounded-lg bg-navin-light flex items-center justify-center flex-shrink-0">
                <LogIn size={18} className="text-navin-primary" />
              </div>
              <div>
                <p className="font-semibold text-slate-800 text-sm">Se connecter</p>
                <p className="text-xs text-slate-400">Accédez à votre tableau de bord</p>
              </div>
            </Link>

            <Link href="/inscription" className="flex items-center gap-4 p-4 rounded-xl bg-navin-dark hover:bg-navin-secondary transition-colors mb-8">
              <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0">
                <UserPlus size={18} className="text-white" />
              </div>
              <div>
                <p className="font-semibold text-white text-sm">Créer un compte</p>
                <p className="text-xs text-white/70">Rejoignez le réseau NavinMed</p>
              </div>
            </Link>

            <div className="space-y-4 border-t border-slate-100 pt-6">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-navin-light flex items-center justify-center flex-shrink-0">
                  <BarChart2 size={16} className="text-navin-primary" />
                </div>
                <div>
                  <p className="font-semibold text-slate-700 text-sm">Analyses de performance</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Optimisez votre agenda grâce à nos outils d&apos;analyse fiables
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-navin-light flex items-center justify-center flex-shrink-0">
                  <ShieldCheck size={16} className="text-navin-primary" />
                </div>
                <div>
                  <p className="font-semibold text-slate-700 text-sm">Sécurité HDS</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Hébergement de données de santé certifié et sécurisé
                  </p>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}