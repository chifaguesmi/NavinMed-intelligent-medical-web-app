"use client";

import { useState, useRef, useEffect } from "react";
import {
  Camera, User, Save, ArrowLeft, Mail, Phone,
  Lock, Eye, EyeOff, CheckCircle2, XCircle, Users,
  MapPin, PenLine, Stamp, Upload, X, FileCheck, AlertCircle,
} from "lucide-react";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import { AdressePickerField } from "@/components/home/AdressePickerField";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import docteurService, { DocteurProfil } from "@/services/docteurService";
import { authService } from "@/services/auth.service";
import api from "@/lib/api";

// ── Gouvernorats Tunisie ───────────────────────────────────────────────────
const GOUVERNORATS_TUNISIE = [
  "Ariana", "Béja", "Ben Arous", "Bizerte", "Gabès", "Gafsa",
  "Jendouba", "Kairouan", "Kasserine", "Kébili", "Le Kef", "Mahdia",
  "La Manouba", "Médenine", "Monastir", "Nabeul", "Sfax", "Sidi Bouzid",
  "Siliana", "Sousse", "Tataouine", "Tozeur", "Tunis", "Zaghouan",
];

const MAX_IMG_MB = 3;
const ALLOWED_IMG = ["image/jpeg", "image/png", "image/webp"];

// ── Small image uploader (signature / cachet) ──────────────────────────────
function ImageUploader({
  label, hint, icon, preview, onChange, onClear,
}: {
  label: string; hint: string; icon: React.ReactNode;
  preview: string | null;
  onChange: (file: File) => void;
  onClear: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  const handle = (file: File) => {
    setError("");
    if (!ALLOWED_IMG.includes(file.type)) { setError("Format non supporté (JPG, PNG, WEBP)"); return; }
    if (file.size > MAX_IMG_MB * 1024 * 1024) { setError(`Max ${MAX_IMG_MB}MB`); return; }
    onChange(file);
  };

  return (
    <div className="space-y-2">
      <label className="label-navin flex items-center gap-2">
        {icon} {label}
      </label>
      <p className="text-xs text-slate-400 -mt-1">{hint}</p>

      {preview ? (
        <div className="relative inline-block">
          <img
            src={preview}
            alt={label}
            className="h-24 rounded-xl border border-slate-200 object-contain bg-white p-2 shadow-sm"
          />
          <button
            type="button"
            onClick={onClear}
            className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 shadow"
          >
            <X size={12} />
          </button>
          <p className="text-xs text-green-600 font-medium mt-1 flex items-center gap-1">
            <FileCheck size={11} /> Prêt à enregistrer
          </p>
        </div>
      ) : (
        <div
          onClick={() => ref.current?.click()}
          onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handle(f); }}
          onDragOver={(e) => e.preventDefault()}
          className={cn(
            "border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all w-full",
            error ? "border-red-300 bg-red-50" : "border-slate-200 hover:border-navin-primary hover:bg-navin-light/30"
          )}
        >
          <Upload size={18} className="mx-auto mb-1.5 text-slate-400" />
          <p className="text-xs text-slate-500">
            Glissez ou <span className="text-navin-primary font-medium">cliquez ici</span>
          </p>
          <p className="text-xs text-slate-400 mt-0.5">JPG, PNG — max {MAX_IMG_MB}MB</p>
        </div>
      )}
      <input ref={ref} type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden"
        onChange={(e) => { if (e.target.files?.[0]) handle(e.target.files[0]); }} />
      {error && (
        <p className="text-red-500 text-xs flex items-center gap-1">
          <AlertCircle size={11} /> {error}
        </p>
      )}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────
export default function ModifierProfilPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [photo,        setPhoto]        = useState<string | null>(null);
  const [photoFile,    setPhotoFile]    = useState<File | null>(null);
  const [docteurId,    setDocteurId]    = useState<string>("");
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [modeAssistant,  setModeAssistant]  = useState(false);
  const [togglingMode,   setTogglingMode]   = useState(false);

  const [form, setForm] = useState({
    nom: "", prenom: "", email: "",
    telephone: "", adresse: "", specialite: "",
    ordre: "",   // gouvernorat
  });
  const [adresseCoords, setAdresseCoords] = useState<{ lat: number; lng: number } | null>(null);

  // ── Signature & Cachet (private — owner only) ──────────────────────────
  const [signatureFile,    setSignatureFile]    = useState<File | null>(null);
  const [signaturePreview, setSignaturePreview] = useState<string | null>(null);
  const [cachetFile,       setCachetFile]       = useState<File | null>(null);
  const [cachetPreview,    setCachetPreview]    = useState<string | null>(null);

  // Password
  const [pwdForm,     setPwdForm]     = useState({ current: "", nouveau: "", confirm: "" });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew,     setShowNew]     = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwdError,    setPwdError]    = useState("");
  const [pwdSuccess,  setPwdSuccess]  = useState(false);
  const [savingPwd,   setSavingPwd]   = useState(false);

  // ── Load profil ────────────────────────────────────────────────────────
  useEffect(() => {
    const fetchProfil = async () => {
      try {
        const user = authService.getCurrentUser();
        setDocteurId(user.user_id);
        const data: DocteurProfil = await docteurService.getProfil(user.user_id);
        setForm({
          nom:       data.nom,
          prenom:    data.prenom,
          email:     data.email,
          telephone: data.telephone,
          adresse:   data.addresse,
          specialite: data.specialite,
          ordre:     data.ordre ?? "",
        });
        setModeAssistant(data.mode_assistant);
        if (data.photo_url) setPhoto(data.photo_url);
        // Load existing signature / cachet previews
        if (data.signature_url) setSignaturePreview(data.signature_url);
        if (data.cachet_url)    setCachetPreview(data.cachet_url);
      } catch (err) {
        console.error("Erreur chargement profil:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfil();
  }, []);

  // ── Password strength ──────────────────────────────────────────────────
  const calcStrength = (pwd: string) => {
    let s = 0;
    if (pwd.length >= 8)          s++;
    if (/[A-Z]/.test(pwd))        s++;
    if (/[0-9]/.test(pwd))        s++;
    if (/[^A-Za-z0-9]/.test(pwd)) s++;
    return s;
  };
  const strength = calcStrength(pwdForm.nouveau);
  const getPwdBarClass = (i: number) => {
    if (i >= strength) return "bar-empty";
    if (strength < 2)  return "bar-weak";
    if (strength < 4)  return "bar-fair";
    return "bar-good";
  };

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result as string);
    reader.readAsDataURL(file);
  };

  // Helper: file → base64 preview
  const toPreview = (file: File, set: (s: string) => void) => {
    const r = new FileReader();
    r.onload = () => set(r.result as string);
    r.readAsDataURL(file);
  };

  // ── Save ───────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let finalPhotoUrl = photo;

      // 1. Upload photo
      if (photoFile) {
        const url = await docteurService.uploadPhoto(docteurId, photoFile);
        finalPhotoUrl = url;
        setPhoto(url);
        setPhotoFile(null);
      }

      // 2. Upload signature
      if (signatureFile) {
        const fd = new FormData();
        fd.append("file", signatureFile);
        const res = await api.post(`/docteurs/${docteurId}/signature`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setSignaturePreview(res.data.signature_url ?? signaturePreview);
        setSignatureFile(null);
      }

      // 3. Upload cachet
      if (cachetFile) {
        const fd = new FormData();
        fd.append("file", cachetFile);
        const res = await api.post(`/docteurs/${docteurId}/cachet`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setCachetPreview(res.data.cachet_url ?? cachetPreview);
        setCachetFile(null);
      }

      // 4. Update profile fields
      await docteurService.updateProfil(docteurId, {
        nom:       form.nom,
        prenom:    form.prenom,
        email:     form.email,
        telephone: form.telephone,
        addresse:  form.adresse,
        ordre:     form.ordre,
        ...(adresseCoords && {
          latitude:  adresseCoords.lat,
          longitude: adresseCoords.lng,
        }),
      });

      // 5. Sync localStorage avatar
      if (finalPhotoUrl) {
        const user = JSON.parse(localStorage.getItem("user") || "{}");
        user.avatar_url = finalPhotoUrl;
        user.photo_url  = finalPhotoUrl;
        localStorage.setItem("user", JSON.stringify(user));
        window.dispatchEvent(new Event("avatar-updated"));
      }

      showToast("success", "Profil mis à jour avec succès !");
      setTimeout(() => router.push("/medecin/profil"), 1500);
    } catch {
      showToast("error", "Erreur lors de la mise à jour.");
    } finally {
      setSaving(false);
    }
  };

  // ── Toggle mode assistant ──────────────────────────────────────────────
  const handleToggleModeAssistant = async () => {
    setTogglingMode(true);
    try {
      const result = await docteurService.toggleModeAssistant(docteurId, !modeAssistant);
      setModeAssistant(result.mode_assistant);
      showToast("success", result.mode_assistant ? "Mode assistant activé" : "Mode assistant désactivé");
      router.refresh();
    } catch {
      showToast("error", "Erreur lors du changement de mode.");
    } finally {
      setTogglingMode(false);
    }
  };

  // ── Change password ────────────────────────────────────────────────────
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(""); setPwdSuccess(false);
    if (!pwdForm.current.trim())  { setPwdError("Veuillez entrer votre mot de passe actuel."); return; }
    if (!pwdForm.nouveau.trim())  { setPwdError("Veuillez entrer un nouveau mot de passe."); return; }
    if (strength < 3)             { setPwdError("Le nouveau mot de passe n'est pas assez sécurisé."); return; }
    if (pwdForm.nouveau !== pwdForm.confirm) { setPwdError("Les mots de passe ne correspondent pas."); return; }
    setSavingPwd(true);
    try {
      await authService.changePassword({
        ancien_mot_de_passe: pwdForm.current,
        nouveau_mot_de_passe: pwdForm.nouveau,
        confirmation: pwdForm.confirm,
      });
      setPwdSuccess(true);
      setPwdForm({ current: "", nouveau: "", confirm: "" });
      setTimeout(() => setPwdSuccess(false), 3000);
    } catch {
      setPwdError("Mot de passe actuel incorrect.");
    } finally {
      setSavingPwd(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="ml-60 flex-1 flex items-center justify-center">
          <div className="text-slate-400 text-sm animate-pulse">Chargement...</div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="ml-60 flex-1 p-6">

        {/* Toast */}
        {toast && (
          <div className={`fixed top-6 right-6 z-50 px-5 py-4 rounded-xl shadow-lg border flex items-center gap-2 ${
            toast.type === "success"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}>
            {toast.type === "success" ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
            <p className="text-sm font-medium">{toast.message}</p>
          </div>
        )}

        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />

        <div className="flex justify-end mb-4">
          <NotificationPanel />
        </div>

        <div className="mb-5">
          <h1 className="text-2xl font-bold text-navin-dark">Modifier le profil</h1>
          <p className="text-slate-500 text-sm mt-0.5">Mettez à jour vos informations personnelles.</p>
        </div>

        <div className="grid grid-cols-3 gap-6 max-w-5xl">

          {/* ── Left col ── */}
          <div className="space-y-4">

            {/* Avatar */}
            <div className="card-navin flex flex-col items-center text-center">
              <div className="relative w-24 h-24 cursor-pointer group mb-4"
                onClick={() => fileInputRef.current?.click()}>
                <div className="w-24 h-24 rounded-2xl bg-navin-light flex items-center justify-center overflow-hidden">
                  {photo
                    ? <img src={photo} alt="Photo" className="w-full h-full object-cover rounded-2xl" />
                    : <User size={40} className="text-navin-primary" />}
                </div>
                <div className="absolute inset-0 rounded-2xl bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera size={20} className="text-white" />
                </div>
                <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-navin-primary rounded-full flex items-center justify-center shadow-md">
                  <Camera size={13} className="text-white" />
                </div>
              </div>
              {photoFile && (
                <p className="text-xs text-navin-primary font-medium mb-1">
                  📸 Photo prête — cliquez Enregistrer
                </p>
              )}
              <p className="text-sm font-semibold text-navin-dark">Dr. {form.prenom} {form.nom}</p>
              <p className="text-xs text-slate-400 mt-1">{form.specialite}</p>
              <p className="text-xs text-slate-400 mt-4 leading-relaxed">
                Cliquez sur la photo pour modifier votre avatar
              </p>
            </div>

            {/* Mode assistant */}
            <div className="card-navin">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-4 rounded-full bg-navin-primary" />
                <p className="text-sm font-semibold text-navin-dark flex items-center gap-2">
                  <Users size={14} className="text-navin-primary" /> Mode assistant
                </p>
              </div>
              <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                {modeAssistant
                  ? "L'assistant gère les confirmations et annulations de rendez-vous."
                  : "Vous gérez vous-même les rendez-vous."}
              </p>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${modeAssistant ? "text-green-500" : "text-slate-400"}`}>
                  {modeAssistant ? "Activé" : "Désactivé"}
                </span>
                <button
                  type="button"
                  disabled={togglingMode}
                  onClick={handleToggleModeAssistant}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ${
                    modeAssistant ? "bg-navin-primary" : "bg-slate-300"
                  } ${togglingMode ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
                    modeAssistant ? "translate-x-6" : "translate-x-1"
                  }`} />
                </button>
              </div>
            </div>

            {/* ── SECTION PRIVÉE: Signature + Cachet ── */}
            <div className="card-navin border-2 border-dashed border-navin-primary/30 bg-navin-light/20">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-1 h-4 rounded-full bg-navin-primary" />
                <p className="text-sm font-semibold text-navin-dark">Documents privés</p>
                <span className="ml-auto text-[10px] bg-navin-primary/10 text-navin-primary font-semibold px-2 py-0.5 rounded-full">
                  🔒 Vous seul
                </span>
              </div>
              <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                Votre signature et cachet sont confidentiels — uniquement visibles sur votre propre profil.
              </p>

              <div className="space-y-5">
                <ImageUploader
                  label="Signature"
                  hint="Votre signature manuscrite numérisée"
                  icon={<PenLine size={13} className="text-slate-400" />}
                  preview={signaturePreview}
                  onChange={(f) => { setSignatureFile(f); toPreview(f, setSignaturePreview); }}
                  onClear={() => { setSignatureFile(null); setSignaturePreview(null); }}
                />
                <ImageUploader
                  label="Cachet du cabinet"
                  hint="Tampon ou cachet officiel de votre cabinet"
                  icon={<Stamp size={13} className="text-slate-400" />}
                  preview={cachetPreview}
                  onChange={(f) => { setCachetFile(f); toPreview(f, setCachetPreview); }}
                  onClear={() => { setCachetFile(null); setCachetPreview(null); }}
                />
              </div>
            </div>

          </div>

          {/* ── Right col ── */}
          <div className="col-span-2 space-y-6">

            {/* Profile form */}
            <div className="card-navin">
              <form onSubmit={handleSubmit} className="space-y-5">

                {/* Identité */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-1 h-4 rounded-full bg-navin-primary" />
                    <p className="text-sm font-semibold text-navin-dark">Identité</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label-navin">Nom</label>
                      <input type="text" name="nom" value={form.nom}
                        onChange={handleChange} placeholder="Votre nom" className="input-navin" />
                    </div>
                    <div>
                      <label className="label-navin">Prénom</label>
                      <input type="text" name="prenom" value={form.prenom}
                        onChange={handleChange} placeholder="Votre prénom" className="input-navin" />
                    </div>
                  </div>
                </div>

                {/* Contact */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-1 h-4 rounded-full bg-navin-primary" />
                    <p className="text-sm font-semibold text-navin-dark">Contact</p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="label-navin">Email</label>
                      <div className="relative">
                        <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input type="email" name="email" value={form.email}
                          onChange={handleChange} placeholder="votre@email.com" className="input-navin pl-9" />
                      </div>
                    </div>
                    <div>
                      <label className="label-navin">Téléphone</label>
                      <div className="relative">
                        <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input type="tel" name="telephone" value={form.telephone}
                          onChange={handleChange} placeholder="+216 XX XXX XXX" className="input-navin pl-9" />
                      </div>
                    </div>

                    {/* ✅ Adresse with GPS map picker */}
                    <AdressePickerField
                      value={form.adresse}
                      coords={adresseCoords}
                      onChange={(addr, coords) => {
                        setForm((prev) => ({ ...prev, adresse: addr }));
                        setAdresseCoords(coords);
                      }}
                    />
                  </div>
                </div>

                {/* ✅ Gouvernorat dropdown */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-1 h-4 rounded-full bg-navin-primary" />
                    <p className="text-sm font-semibold text-navin-dark">Localisation</p>
                  </div>
                  <div>
                    <label className="label-navin flex items-center gap-1.5">
                      <MapPin size={13} className="text-slate-400" /> Gouvernorat
                    </label>
                    <select
                      name="ordre"
                      value={form.ordre}
                      onChange={handleChange}
                      className="select-navin"
                    >
                      <option value="">Sélectionner un gouvernorat...</option>
                      {GOUVERNORATS_TUNISIE.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <button type="button" onClick={() => router.push("/medecin/profil")}
                    className="btn-navin-outline flex items-center gap-2">
                    <ArrowLeft size={14} /> Annuler
                  </button>
                  <button type="submit" disabled={saving} className="btn-navin flex items-center gap-2">
                    <Save size={14} /> {saving ? "Enregistrement..." : "Enregistrer"}
                  </button>
                </div>
              </form>
            </div>

            {/* Change password */}
            <div className="card-navin">
              <div className="flex items-center gap-2 mb-5">
                <div className="w-1 h-4 rounded-full bg-navin-primary" />
                <p className="text-sm font-semibold text-navin-dark flex items-center gap-2">
                  <Lock size={14} className="text-navin-primary" /> Changer le mot de passe
                </p>
              </div>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                {/* Current */}
                <div>
                  <label className="label-navin">Mot de passe actuel</label>
                  <div className="relative">
                    <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type={showCurrent ? "text" : "password"} placeholder="••••••••"
                      value={pwdForm.current}
                      onChange={(e) => { setPwdForm(p => ({ ...p, current: e.target.value })); setPwdError(""); }}
                      className="input-navin pl-9 pr-10" />
                    <button type="button" onClick={() => setShowCurrent(!showCurrent)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* New */}
                <div>
                  <label className="label-navin">Nouveau mot de passe</label>
                  <div className="relative">
                    <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type={showNew ? "text" : "password"} placeholder="••••••••"
                      value={pwdForm.nouveau}
                      onChange={(e) => { setPwdForm(p => ({ ...p, nouveau: e.target.value })); setPwdError(""); }}
                      className="input-navin pl-9 pr-10" />
                    <button type="button" onClick={() => setShowNew(!showNew)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {pwdForm.nouveau.length > 0 && (
                    <div className="password-meter">
                      <div className="bars-container">
                        {[...Array(4)].map((_, i) => (
                          <div key={i} className={cn("pwd-bar", getPwdBarClass(i))} />
                        ))}
                      </div>
                      <div className="rules-grid">
                        {[
                          { label: "8+ caractères",      test: pwdForm.nouveau.length >= 8 },
                          { label: "1 majuscule",         test: /[A-Z]/.test(pwdForm.nouveau) },
                          { label: "1 chiffre",           test: /[0-9]/.test(pwdForm.nouveau) },
                          { label: "1 caractère spécial", test: /[^A-Za-z0-9]/.test(pwdForm.nouveau) },
                        ].map(({ label, test }) => (
                          <div key={label} className={cn("pwd-rule", test && "pwd-rule-valid")}>
                            {test ? <CheckCircle2 className="icon-sm" /> : <XCircle className="icon-sm" />} {label}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Confirm */}
                <div>
                  <label className="label-navin">Confirmer le nouveau mot de passe</label>
                  <div className="relative">
                    <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type={showConfirm ? "text" : "password"} placeholder="••••••••"
                      value={pwdForm.confirm}
                      onChange={(e) => { setPwdForm(p => ({ ...p, confirm: e.target.value })); setPwdError(""); }}
                      className={`input-navin pl-9 pr-10 ${
                        pwdForm.confirm && pwdForm.nouveau !== pwdForm.confirm ? "border-red-400" : ""
                      } ${
                        pwdForm.confirm && pwdForm.nouveau === pwdForm.confirm ? "border-green-400" : ""
                      }`} />
                    <button type="button" onClick={() => setShowConfirm(!showConfirm)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {pwdForm.confirm && (
                    <p className={`text-xs mt-1 flex items-center gap-1 ${
                      pwdForm.nouveau === pwdForm.confirm ? "text-green-500" : "text-red-500"
                    }`}>
                      {pwdForm.nouveau === pwdForm.confirm
                        ? <><CheckCircle2 size={12} /> Les mots de passe correspondent</>
                        : <><XCircle size={12} /> Les mots de passe ne correspondent pas</>}
                    </p>
                  )}
                </div>

                {pwdError && (
                  <div className="flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-xl">
                    <XCircle size={14} className="text-red-500 flex-shrink-0" />
                    <p className="text-xs text-red-600">{pwdError}</p>
                  </div>
                )}
                {pwdSuccess && (
                  <div className="flex items-center gap-2 px-4 py-3 bg-green-50 border border-green-200 rounded-xl">
                    <CheckCircle2 size={14} className="text-green-500 flex-shrink-0" />
                    <p className="text-xs text-green-600">Mot de passe mis à jour avec succès !</p>
                  </div>
                )}
                <div className="flex justify-end pt-1">
                  <button type="submit" disabled={savingPwd} className="btn-navin flex items-center gap-2 text-sm">
                    <Lock size={14} /> {savingPwd ? "Mise à jour..." : "Mettre à jour le mot de passe"}
                  </button>
                </div>
              </form>
            </div>

          </div>
        </div>
      </main>
      <MessagesPanel />
    </div>
  );
}