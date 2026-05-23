"use client";

/**
 * Page d'inscription — MÉDECINS UNIQUEMENT.
 * Les secrétaires/assistants sont désormais ajoutés directement
 * par le médecin depuis son tableau de bord (bouton "Ajouter une secrétaire").
 * Le rôle "assistant" a été retiré de ce formulaire.
 */

import React, { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { AdressePickerField } from "@/components/home/AdressePickerField";
import {
  Mail, Eye, EyeOff,
  Briefcase, IdCard, CheckCircle2, XCircle,
  Phone, Building2, Award, Clock, FileText, Loader2,
  Upload, X, FileCheck, AlertCircle, MapPin,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "@/lib/api";

type DocFile = { file: File | null; preview: string; error: string; };
const EMPTY_DOC: DocFile = { file: null, preview: "", error: "" };
const MAX_SIZE_MB = 5;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

const GOUVERNORATS_TUNISIE = [
  "Ariana", "Béja", "Ben Arous", "Bizerte", "Gabès", "Gafsa",
  "Jendouba", "Kairouan", "Kasserine", "Kébili", "Le Kef", "Mahdia",
  "La Manouba", "Médenine", "Monastir", "Nabeul", "Sfax", "Sidi Bouzid",
  "Siliana", "Sousse", "Tataouine", "Tozeur", "Tunis", "Zaghouan",
];

const COUNTRY_CODES = [
  { code: "+216", flag: "🇹🇳", digits: 8  },
  { code: "+213", flag: "🇩🇿", digits: 9  },
  { code: "+212", flag: "🇲🇦", digits: 9  },
  { code: "+33",  flag: "🇫🇷", digits: 9  },
  { code: "+32",  flag: "🇧🇪", digits: 9  },
  { code: "+41",  flag: "🇨🇭", digits: 9  },
  { code: "+49",  flag: "🇩🇪", digits: 10 },
  { code: "+44",  flag: "🇬🇧", digits: 10 },
  { code: "+39",  flag: "🇮🇹", digits: 10 },
  { code: "+34",  flag: "🇪🇸", digits: 9  },
  { code: "+1",   flag: "🇺🇸", digits: 10 },
  { code: "+90",  flag: "🇹🇷", digits: 10 },
  { code: "+971", flag: "🇦🇪", digits: 9  },
  { code: "+966", flag: "🇸🇦", digits: 9  },
  { code: "+20",  flag: "🇪🇬", digits: 10 },
];

const FIELD_LABELS: Record<string, string> = {
  nom: "Nom", prenom: "Prénom", email: "Email",
  rpps: "Numéro RPPS", specialite: "Spécialité",
  hopital: "Hôpital / Cabinet", telephone: "Téléphone",
  adresse: "Adresse", ordre: "Gouvernorat",
  experience: "Années d'expérience", password: "Mot de passe",
  docDiplome: "Diplôme de médecine",
  docOrdre: "Attestation Ordre des Médecins",
  docPasseport: "Passeport",
  docJustificatif: "Justificatif d'exercice",
};

const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
const isValidPhone = (p: string, d: number) => new RegExp(`^\\d{${d}}$`).test(p.replace(/\s/g, ""));

function DocUploader({ id, label, icon, description, value, onChange }: {
  id: string; label: string; icon: React.ReactNode; description: string;
  value: DocFile; onChange: (doc: DocFile) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      onChange({ file: null, preview: "", error: "Format non supporté (PDF, JPG, PNG uniquement)" });
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      onChange({ file: null, preview: "", error: `Fichier trop volumineux (max ${MAX_SIZE_MB}MB)` });
      return;
    }
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : "";
    onChange({ file, preview, error: "" });
  };

  return (
    <div id={`field-${id}`} className="space-y-1 scroll-mt-24">
      <label className="label-navin flex items-center gap-2">
        {icon} {label} <span className="text-red-400 text-xs">*</span>
      </label>
      <p className="text-xs text-slate-400 mb-2">{description}</p>
      {value.file ? (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-green-50 border border-green-200">
          <FileCheck size={18} className="text-green-500 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-green-700 truncate">{value.file.name}</p>
            <p className="text-xs text-green-500">{(value.file.size / 1024).toFixed(0)} KB</p>
          </div>
          <button type="button" onClick={() => onChange(EMPTY_DOC)}
            className="text-green-400 hover:text-red-500 transition-colors">
            <X size={16} />
          </button>
        </div>
      ) : (
        <div
          onClick={() => inputRef.current?.click()}
          onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
          onDragOver={(e) => e.preventDefault()}
          className={cn(
            "border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all",
            value.error ? "border-red-300 bg-red-50" : "border-slate-200 hover:border-navin-primary hover:bg-navin-light/30"
          )}>
          <Upload size={20} className="mx-auto mb-2 text-slate-400" />
          <p className="text-xs text-slate-500">Glissez votre fichier ou <span className="text-navin-primary font-medium">cliquez ici</span></p>
          <p className="text-xs text-slate-400 mt-1">PDF, JPG, PNG — max {MAX_SIZE_MB}MB</p>
        </div>
      )}
      <input ref={inputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden"
        onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }} />
      {value.error && <p className="text-red-500 text-xs flex items-center gap-1 mt-1"><AlertCircle size={12} /> {value.error}</p>}
    </div>
  );
}

export default function SignUpPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [password,     setPassword]     = useState("");
  const [loading,      setLoading]      = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error" | null; message: string }>({ type: null, message: "" });

  const [specialitesDB,   setSpecialitesDB]   = useState<string[]>([]);
  const [specialite,      setSpecialite]      = useState("");
  const [autreSpecialite, setAutreSpecialite] = useState("");
  const [showAutreInput,  setShowAutreInput]  = useState(false);

  const [countryCode,         setCountryCode]         = useState("+216");
  const [telephoneNum,        setTelephoneNum]        = useState("");
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const countryRef = useRef<HTMLDivElement>(null);

  const [docDiplome,      setDocDiplome]      = useState<DocFile>(EMPTY_DOC);
  const [docOrdre,        setDocOrdre]        = useState<DocFile>(EMPTY_DOC);
  const [docPasseport,    setDocPasseport]    = useState<DocFile>(EMPTY_DOC);
  const [docJustificatif, setDocJustificatif] = useState<DocFile>(EMPTY_DOC);

  const [nom,           setNom]           = useState("");
  const [prenom,        setPrenom]        = useState("");
  const [email,         setEmail]         = useState("");
  const [rpps,          setRpps]          = useState("");
  const [hopital,       setHopital]       = useState("");
  const [adresse,       setAdresse]       = useState("");
  const [adresseCoords, setAdresseCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [ordre,         setOrdre]         = useState("");
  const [experience,    setExperience]    = useState("");
  const [description,   setDescription]   = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const currentCountry = COUNTRY_CODES.find((c) => c.code === countryCode) ?? COUNTRY_CODES[0];

  useEffect(() => {
    api.get("/docteurs").then((res) => {
      const specs = [...new Set(res.data.map((d: { specialite: string }) => d.specialite).filter(Boolean))] as string[];
      setSpecialitesDB(specs.sort());
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (countryRef.current && !countryRef.current.contains(e.target as Node))
        setShowCountryDropdown(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const calcStrength = (pwd: string) => {
    let s = 0;
    if (pwd.length >= 8) s++;
    if (/[A-Z]/.test(pwd)) s++;
    if (/[0-9]/.test(pwd)) s++;
    if (/[^A-Za-z0-9]/.test(pwd)) s++;
    return s;
  };
  const passwordStrength = calcStrength(password);
  const getPwdBarClass = (i: number) => {
    if (i >= passwordStrength) return "bar-empty";
    if (passwordStrength < 2) return "bar-weak";
    if (passwordStrength < 4) return "bar-fair";
    return "bar-good";
  };

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast({ type: null, message: "" }), 6000);
  };
  const clearError = (f: string) => setErrors((prev) => ({ ...prev, [f]: "" }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!nom.trim())    newErrors.nom    = "Nom requis.";
    if (!prenom.trim()) newErrors.prenom = "Prénom requis.";
    if (!email.trim())  newErrors.email  = "Email requis.";
    else if (!isValidEmail(email)) newErrors.email = "Format email invalide.";

    if (!rpps.trim())         newErrors.rpps = "Numéro RPPS requis.";
    else if (rpps.length < 8) newErrors.rpps = "RPPS invalide (min 8 caractères).";

    const finalSpec = showAutreInput ? autreSpecialite.trim() : specialite;
    if (!finalSpec) newErrors.specialite = "Spécialité requise.";
    else if (showAutreInput && autreSpecialite.trim().length < 3)
      newErrors.specialite = "Spécialité trop courte (min 3 caractères).";

    if (!hopital.trim())  newErrors.hopital    = "Hôpital requis.";
    if (!adresse.trim())  newErrors.adresse    = "Adresse requise.";
    if (!ordre.trim())    newErrors.ordre      = "Gouvernorat requis.";
    if (!experience)      newErrors.experience = "Expérience requise.";
    else if (parseInt(experience) < 0) newErrors.experience = "Expérience invalide.";

    if (!telephoneNum.trim()) newErrors.telephone = "Téléphone requis.";
    else if (!isValidPhone(telephoneNum, currentCountry.digits))
      newErrors.telephone = `${currentCountry.digits} chiffres requis pour ${countryCode}.`;

    if (!docDiplome.file)      newErrors.docDiplome      = "Diplôme requis.";
    if (!docOrdre.file)        newErrors.docOrdre        = "Attestation Ordre requise.";
    if (!docPasseport.file)    newErrors.docPasseport    = "Passeport requis.";
    if (!docJustificatif.file) newErrors.docJustificatif = "Justificatif d'exercice requis.";

    if (!password.trim())          newErrors.password = "Mot de passe requis.";
    else if (passwordStrength < 3) newErrors.password = "Mot de passe trop faible.";

    setErrors(newErrors);

    const errorEntries = Object.entries(newErrors).filter(([, v]) => Boolean(v));
    if (errorEntries.length > 0) {
      const firstKey = errorEntries[0][0];
      showToast("error", `Champ manquant : ${FIELD_LABELS[firstKey] ?? firstKey}.${errorEntries.length > 1 ? ` (+${errorEntries.length - 1} autre${errorEntries.length > 2 ? "s" : ""})` : ""}`);
      const el = document.getElementById(`field-${firstKey}`);
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.querySelector<HTMLElement>("input,select,textarea,button")?.focus(); }
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("nom",          nom);
      fd.append("prenom",       prenom);
      fd.append("email",        email);
      fd.append("mot_de_passe", password);
      fd.append("specialite",   finalSpec);
      fd.append("rpps",         rpps);
      fd.append("hopital",      hopital);
      fd.append("addresse",     adresse);
      fd.append("telephone",    `${countryCode}${telephoneNum.replace(/\s/g, "")}`);
      fd.append("ordre",        ordre);
      fd.append("experience",   experience);
      fd.append("description",  description || "");
      fd.append("latitude",     adresseCoords?.lat?.toString() ?? "");
      fd.append("longitude",    adresseCoords?.lng?.toString() ?? "");
      fd.append("doc_diplome",        docDiplome.file!);
      fd.append("doc_ordre_medecins", docOrdre.file!);
      fd.append("doc_passeport",      docPasseport.file!);
      fd.append("doc_justificatif",   docJustificatif.file!);

      const res = await api.post("/auth/register-medecin", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      showToast("success", "✅ Inscription soumise ! Vos documents sont en cours de vérification (48h max).");

      if (adresseCoords) {
        setTimeout(() => router.push("/sign-in"), 6000);
      } else {
        localStorage.setItem("pending_docteur_id", res.data.docteur_id);
        setTimeout(() => router.push("/inscription/localisation"), 1500);
      }
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      if (typeof detail === "string") {
        if (detail.includes("email"))     showToast("error", "Un compte avec cet email existe déjà.");
        else if (detail.includes("rpps")) showToast("error", "Ce numéro RPPS est déjà utilisé.");
        else showToast("error", detail);
      } else {
        showToast("error", "Une erreur est survenue. Veuillez réessayer.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-container">

      {/* Toast */}
      {toast.type && (
        <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border max-w-sm ${
          toast.type === "success" ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"
        }`}>
          {toast.type === "success"
            ? <CheckCircle2 className="text-green-500 flex-shrink-0 w-5 h-5" />
            : <XCircle      className="text-red-500 flex-shrink-0 w-5 h-5" />}
          <p className="text-sm font-medium">{toast.message}</p>
        </div>
      )}

      <div className={cn("card-navin", "auth-card")}>
        <div className="auth-header">
          <h1 className="auth-title">Créer un compte médecin</h1>
          <p className="auth-subtitle">
            Renseignez vos informations professionnelles pour accéder à la plateforme NavinMed.
          </p>
          {/* Info: secretaries are added by the doctor */}
          <div className="mt-3 flex items-start gap-2 px-4 py-3 rounded-xl bg-blue-50 border border-blue-100">
            <AlertCircle size={14} className="text-blue-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-700">
              Vous êtes secrétaire ? Vous n&apos;avez pas besoin de vous inscrire.
              Votre médecin vous ajoutera directement depuis son tableau de bord et vous recevrez vos accès par email.
            </p>
          </div>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>

          {/* Nom & Prénom */}
          <div className="auth-grid-2">
            <div id="field-nom" className="auth-input-group scroll-mt-24">
              <label className="label-navin">Nom</label>
              <input type="text" placeholder="Dupont"
                className={cn("input-navin", errors.nom && "border-red-400")}
                value={nom} onChange={(e) => { setNom(e.target.value); clearError("nom"); }} />
              {errors.nom && <p className="text-red-500 text-xs mt-1">{errors.nom}</p>}
            </div>
            <div id="field-prenom" className="auth-input-group scroll-mt-24">
              <label className="label-navin">Prénom</label>
              <input type="text" placeholder="Jean"
                className={cn("input-navin", errors.prenom && "border-red-400")}
                value={prenom} onChange={(e) => { setPrenom(e.target.value); clearError("prenom"); }} />
              {errors.prenom && <p className="text-red-500 text-xs mt-1">{errors.prenom}</p>}
            </div>
          </div>

          {/* Email */}
          <div id="field-email" className="auth-input-group scroll-mt-24">
            <label className="label-navin">Email professionnel</label>
            <div className="auth-relative">
              <Mail className="auth-icon-left" />
              <input type="email" placeholder="nom@hopital.fr"
                className={cn("input-navin", "auth-input-left", errors.email && "border-red-400")}
                value={email} onChange={(e) => { setEmail(e.target.value); clearError("email"); }} />
            </div>
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
          </div>

          <div className="border-t border-slate-100 my-6" />

          {/* RPPS */}
          <div id="field-rpps" className="auth-input-group scroll-mt-24">
            <div className="flex items-center justify-between">
              <label className="label-navin !mb-0">Numéro RPPS</label>
              <span className="text-xs text-slate-400">Requis pour certification</span>
            </div>
            <div className="auth-relative">
              <IdCard className="auth-icon-left" />
              <input type="text" placeholder="ex: 10101234567"
                className={cn("input-navin", "auth-input-left", errors.rpps && "border-red-400")}
                value={rpps} onChange={(e) => { setRpps(e.target.value); clearError("rpps"); }} />
            </div>
            {errors.rpps && <p className="text-red-500 text-xs mt-1">{errors.rpps}</p>}
          </div>

          {/* Spécialité */}
          <div id="field-specialite" className="auth-input-group scroll-mt-24">
            <label className="label-navin flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-slate-400" /> Spécialité
            </label>
            <select
              className={cn("select-navin", errors.specialite && "border-red-400")}
              value={showAutreInput ? "autre" : specialite}
              onChange={(e) => {
                clearError("specialite");
                if (e.target.value === "autre") { setShowAutreInput(true); setSpecialite(""); }
                else { setShowAutreInput(false); setSpecialite(e.target.value); setAutreSpecialite(""); }
              }}>
              <option value="">Sélectionner une spécialité...</option>
              {specialitesDB.map((s) => <option key={s} value={s}>{s}</option>)}
              <option value="autre">Autre</option>
            </select>
            {showAutreInput && (
              <div className="mt-2">
                <input type="text" placeholder="Entrez votre spécialité"
                  className={cn("input-navin", errors.specialite && "border-red-400")}
                  value={autreSpecialite}
                  onChange={(e) => { setAutreSpecialite(e.target.value); clearError("specialite"); }} />
                <p className="text-xs text-slate-400 mt-1">Cette spécialité sera ajoutée après validation de votre compte.</p>
              </div>
            )}
            {errors.specialite && <p className="text-red-500 text-xs mt-1">{errors.specialite}</p>}
          </div>

          {/* Hôpital + Téléphone */}
          <div className="auth-grid-2">
            <div id="field-hopital" className="auth-input-group scroll-mt-24">
              <label className="label-navin">Hôpital / Cabinet</label>
              <div className="auth-relative">
                <Building2 className="auth-icon-left" />
                <input type="text" placeholder="Hôpital Santé Avenir"
                  className={cn("input-navin", "auth-input-left", errors.hopital && "border-red-400")}
                  value={hopital} onChange={(e) => { setHopital(e.target.value); clearError("hopital"); }} />
              </div>
              {errors.hopital && <p className="text-red-500 text-xs mt-1">{errors.hopital}</p>}
            </div>

            <div id="field-telephone" className="auth-input-group scroll-mt-24">
              <label className="label-navin">Téléphone</label>
              <div className="flex gap-2">
                <div ref={countryRef} className="relative flex-shrink-0" style={{ width: "90px" }}>
                  <button type="button" onClick={() => setShowCountryDropdown(p => !p)}
                    className="input-navin w-full flex items-center gap-1 text-sm cursor-pointer">
                    <span className="text-base">{currentCountry.flag}</span>
                    <span className="text-slate-600 text-xs">{currentCountry.code}</span>
                    <span className="ml-auto text-slate-400 text-xs">▾</span>
                  </button>
                  {showCountryDropdown && (
                    <div className="absolute top-full left-0 z-50 bg-white border border-slate-200 rounded-xl shadow-xl mt-1 max-h-52 overflow-y-auto w-44">
                      {COUNTRY_CODES.map((c) => (
                        <button key={c.code} type="button"
                          onClick={() => { setCountryCode(c.code); setTelephoneNum(""); clearError("telephone"); setShowCountryDropdown(false); }}
                          className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-navin-light transition-colors ${countryCode === c.code ? "bg-navin-light text-navin-primary font-semibold" : "text-slate-700"}`}>
                          <span className="text-base">{c.flag}</span>
                          <span className="text-xs">{c.code}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="relative flex-1">
                  <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="text" inputMode="numeric" placeholder={"X".repeat(currentCountry.digits)}
                    value={telephoneNum}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "").slice(0, currentCountry.digits);
                      setTelephoneNum(val);
                      setErrors(prev => ({ ...prev, telephone: val.length > 0 && val.length !== currentCountry.digits ? `${currentCountry.digits} chiffres requis` : "" }));
                    }}
                    className={cn("input-navin pl-8 w-full", errors.telephone && "border-red-400")} />
                </div>
              </div>
              {errors.telephone && <p className="text-red-500 text-xs mt-1">{errors.telephone}</p>}
              <p className="text-slate-400 text-xs mt-1">{currentCountry.flag} {countryCode} — {currentCountry.digits} chiffres</p>
            </div>
          </div>

          {/* Adresse */}
          <div id="field-adresse" className="scroll-mt-24">
            <AdressePickerField
              value={adresse} coords={adresseCoords} error={errors.adresse}
              onChange={(addr, coords) => { setAdresse(addr); setAdresseCoords(coords); clearError("adresse"); }}
            />
          </div>

          {/* Gouvernorat + Expérience */}
          <div className="auth-grid-2">
            <div id="field-ordre" className="auth-input-group scroll-mt-24">
              <label className="label-navin flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-400" /> Gouvernorat
              </label>
              <select className={cn("select-navin", errors.ordre && "border-red-400")}
                value={ordre} onChange={(e) => { setOrdre(e.target.value); clearError("ordre"); }}>
                <option value="">Sélectionner un gouvernorat...</option>
                {GOUVERNORATS_TUNISIE.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              {errors.ordre && <p className="text-red-500 text-xs mt-1">{errors.ordre}</p>}
            </div>
            <div id="field-experience" className="auth-input-group scroll-mt-24">
              <label className="label-navin flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" /> Années d'expérience
              </label>
              <div className="auth-relative">
                <Clock className="auth-icon-left" />
                <input type="number" placeholder="ex: 10" min="0" max="60"
                  className={cn("input-navin", "auth-input-left", errors.experience && "border-red-400")}
                  value={experience} onChange={(e) => { setExperience(e.target.value); clearError("experience"); }} />
              </div>
              {errors.experience && <p className="text-red-500 text-xs mt-1">{errors.experience}</p>}
            </div>
          </div>

          {/* Description */}
          <div className="auth-input-group">
            <label className="label-navin flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-400" />
              Description <span className="text-slate-400 font-normal text-xs">(optionnel)</span>
            </label>
            <textarea placeholder="Décrivez brièvement votre pratique médicale..."
              className="input-navin resize-none h-20"
              value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          {/* Documents */}
          <div className="border-t border-slate-100 pt-6 mt-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-navin-light flex items-center justify-center">
                <FileCheck size={16} className="text-navin-primary" />
              </div>
              <div>
                <p className="font-semibold text-slate-800 text-sm">Documents de vérification</p>
                <p className="text-xs text-slate-400">Ces documents seront examinés par l'équipe NavinMed sous 48h</p>
              </div>
            </div>
            <div className="space-y-4">
              <DocUploader id="docDiplome" label="Diplôme de médecine" icon={<Award size={14} className="text-slate-400" />} description="Scan ou photo de votre diplôme de médecin" value={docDiplome} onChange={setDocDiplome} />
              {errors.docDiplome && <p className="text-red-500 text-xs -mt-2">{errors.docDiplome}</p>}

              <DocUploader id="docOrdre" label="Attestation d'inscription à l'Ordre des Médecins" icon={<IdCard size={14} className="text-slate-400" />} description="Document officiel délivré par l'Ordre National des Médecins" value={docOrdre} onChange={setDocOrdre} />
              {errors.docOrdre && <p className="text-red-500 text-xs -mt-2">{errors.docOrdre}</p>}

              <DocUploader id="docPasseport" label="Passeport" icon={<IdCard size={14} className="text-slate-400" />} description="Page principale de votre passeport en cours de validité" value={docPasseport} onChange={setDocPasseport} />
              {errors.docPasseport && <p className="text-red-500 text-xs -mt-2">{errors.docPasseport}</p>}

              <DocUploader id="docJustificatif" label="Justificatif d'exercice" icon={<Building2 size={14} className="text-slate-400" />} description="Contrat de travail, convention ou attestation de votre hôpital / clinique / cabinet" value={docJustificatif} onChange={setDocJustificatif} />
              {errors.docJustificatif && <p className="text-red-500 text-xs -mt-2">{errors.docJustificatif}</p>}
            </div>
          </div>

          {/* Mot de passe */}
          <div id="field-password" className="auth-input-group scroll-mt-24">
            <label className="label-navin">Mot de passe</label>
            <div className="auth-relative">
              <input type={showPassword ? "text" : "password"} placeholder="Créez un mot de passe sécurisé"
                value={password} onChange={(e) => { setPassword(e.target.value); clearError("password"); }}
                className={cn("input-navin", "auth-input-right", errors.password && "border-red-400")} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="auth-icon-right-btn">
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
            {password.length > 0 && (
              <div className="password-meter">
                <div className="bars-container">
                  {[...Array(4)].map((_, i) => <div key={i} className={cn("pwd-bar", getPwdBarClass(i))} />)}
                </div>
                <div className="rules-grid">
                  {[
                    { label: "8+ caractères",      test: password.length >= 8 },
                    { label: "1 majuscule",         test: /[A-Z]/.test(password) },
                    { label: "1 chiffre",           test: /[0-9]/.test(password) },
                    { label: "1 caractère spécial", test: /[^A-Za-z0-9]/.test(password) },
                  ].map(({ label, test }) => (
                    <div key={label} className={cn("pwd-rule", test && "pwd-rule-valid")}>
                      {test ? <CheckCircle2 className="icon-sm" /> : <XCircle className="icon-sm" />} {label}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Banner */}
          <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-orange-50 border border-orange-100">
            <AlertCircle className="w-4 h-4 text-orange-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-orange-700">
              Votre compte sera en statut <strong>suspendu</strong> jusqu'à vérification de vos documents par l'équipe NavinMed (48h max).
            </p>
          </div>

          <div className="pt-4">
            <button type="submit"
              disabled={loading || (password.length > 0 && passwordStrength < 3)}
              className="btn-navin w-full text-base py-3 flex items-center justify-center gap-2">
              {loading ? <><Loader2 size={18} className="animate-spin" /> Création du compte...</> : "Créer mon compte"}
            </button>
          </div>

          <p className="text-center text-sm text-slate-500 pt-2">
            Vous avez déjà un compte ?{" "}
            <Link href="/sign-in" className="text-navin-primary font-medium hover:underline">Se connecter</Link>
          </p>
        </form>
      </div>
    </div>
  );
}