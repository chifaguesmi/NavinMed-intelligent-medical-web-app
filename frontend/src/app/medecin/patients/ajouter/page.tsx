"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import CustomDatePicker from "@/components/ui/CustomDatePicker";
import docteurService from "@/services/docteurService";
import documentService from "@/services/documentService";
import { authService } from "@/services/auth.service";
import {
  User, Phone, Mail, MapPin, HeartPulse,
  CheckCircle2, XCircle, Save, Activity,
  Plus, Upload, FileText, FlaskConical,
  ScanLine, ClipboardList, X,
} from "lucide-react";

type Gender = "Homme" | "Femme" | "";
type DocType = "Analyse" | "IRM" | "Rapport médical" | "Ordonnance" | "Autre";

type MedicalDoc = {
  id: string;
  type: DocType;
  name: string;
  file: File;
};

const DOC_TYPES: { label: DocType; icon: React.ReactNode }[] = [
  { label: "Analyse",         icon: <FlaskConical size={14} /> },
  { label: "IRM",             icon: <ScanLine size={14} /> },
  { label: "Rapport médical", icon: <ClipboardList size={14} /> },
  { label: "Ordonnance",      icon: <FileText size={14} /> },
  { label: "Autre",           icon: <FileText size={14} /> },
];

export default function AjouterPatientPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    nom: "",
    prenom: "",
    email: "",
    telephone: "",
    adresse: "",
    groupeSanguin: "",
    antecedents: "",
    genre: "" as Gender,
    statut: "Suivi régulier",
  });

  const [dateNaissance, setDateNaissance] = useState<Date | null>(null);
  const [docs, setDocs] = useState<MedicalDoc[]>([]);
  const [pendingType, setPendingType] = useState<DocType>("Analyse");
  const [showDocPanel, setShowDocPanel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error" | null; message: string }>({
    type: null, message: "",
  });

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast({ type: null, message: "" }), 4000);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocs((prev) => [...prev, {
      id: Date.now().toString(),
      type: pendingType,
      name: file.name,
      file,
    }]);
    setShowDocPanel(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeDoc = (id: string) => setDocs((prev) => prev.filter((d) => d.id !== id));

  const validateForm = () => {
    if (!form.nom.trim()) { showToast("error", "Veuillez entrer le nom du patient."); return false; }
    if (!form.prenom.trim()) { showToast("error", "Veuillez entrer le prénom du patient."); return false; }
    if (!form.genre) { showToast("error", "Veuillez sélectionner le genre."); return false; }
    if (!dateNaissance) { showToast("error", "Veuillez sélectionner la date de naissance."); return false; }
    if (!form.telephone.trim()) { showToast("error", "Veuillez entrer le numéro de téléphone."); return false; }
    if (!form.email.trim()) { showToast("error", "Veuillez entrer l'adresse email."); return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) { showToast("error", "L'adresse email n'est pas valide."); return false; }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setSaving(true);
      const user = authService.getCurrentUser();
      const docteurId = user?.user_id || user?.id;
      if (!docteurId) throw new Error("Session expirée.");

      // 1. Créer le patient
      const patient = await docteurService.createPatient({
        nom: form.nom.trim(),
        prenom: form.prenom.trim(),
        email: form.email.trim(),
        numero_telephone: form.telephone.trim(),
        date_naissance: dateNaissance!.toISOString().split("T")[0],
        adresse: form.adresse.trim() || undefined,
        sexe: form.genre === "Homme" ? "M" : "F",
        groupe_sanguin: form.groupeSanguin || undefined,
        antecedents: form.antecedents.trim() || undefined,
        docteur_id: docteurId,
        statut: form.statut,
      });

      // 2. Upload les documents si présents
      if (docs.length > 0 && patient?.id) {
        await Promise.all(
          docs.map((doc) =>
            documentService.uploadDocument(
              patient.id,
              doc.name,
              doc.type,
              doc.file
            ).catch((err) => console.error("Erreur upload doc:", err))
          )
        );
      }

      showToast("success", "Patient ajouté avec succès !");
      setTimeout(() => router.push("/medecin/patients"), 1200);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      showToast("error", e?.response?.data?.detail || e?.message || "Erreur lors de la création.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />

      {toast.type && (
        <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border ${
          toast.type === "success"
            ? "bg-green-50 border-green-200 text-green-800"
            : "bg-red-50 border-red-200 text-red-800"
        }`}>
          {toast.type === "success"
            ? <CheckCircle2 className="text-green-500 flex-shrink-0 w-5 h-5" />
            : <XCircle className="text-red-500 flex-shrink-0 w-5 h-5" />}
          <p className="text-sm font-medium">{toast.message}</p>
        </div>
      )}

      <main className="ml-60 flex-1 p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navin-dark">Nouveau patient</h1>
            <p className="text-slate-400 text-sm mt-0.5">Renseignez les informations du nouveau patient.</p>
          </div>
          <NotificationPanel />
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">

          {/* Informations personnelles */}
          <div className="card-navin">
            <h2 className="font-bold text-navin-dark text-base mb-5">Informations personnelles</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-navin">Nom</label>
                  <div className="relative">
                    <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="text" name="nom" value={form.nom} onChange={handleChange}
                      placeholder="Dupond" className="input-navin pl-9" />
                  </div>
                </div>
                <div>
                  <label className="label-navin">Prénom</label>
                  <div className="relative">
                    <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="text" name="prenom" value={form.prenom} onChange={handleChange}
                      placeholder="Sandra" className="input-navin pl-9" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-navin">Genre</label>
                  <select name="genre" value={form.genre} onChange={handleChange} className="select-navin">
                    <option value="">Sélectionner...</option>
                    <option value="Homme">Homme</option>
                    <option value="Femme">Femme</option>
                  </select>
                </div>
                <div>
                  <label className="label-navin">Date de naissance</label>
                  <CustomDatePicker
                    value={dateNaissance}
                    onChange={setDateNaissance}
                    disablePast={false}
                    disableFuture={true}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Coordonnées */}
          <div className="card-navin">
            <h2 className="font-bold text-navin-dark text-base mb-5">Coordonnées</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-navin">Téléphone</label>
                  <div className="relative">
                    <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="tel" name="telephone" value={form.telephone} onChange={handleChange}
                      placeholder="+216 12 345 678" className="input-navin pl-9" />
                  </div>
                </div>
                <div>
                  <label className="label-navin">Email</label>
                  <div className="relative">
                    <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="email" name="email" value={form.email} onChange={handleChange}
                      placeholder="patient@email.com" className="input-navin pl-9" />
                  </div>
                </div>
              </div>
              <div>
                <label className="label-navin">Adresse</label>
                <div className="relative">
                  <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="text" name="adresse" value={form.adresse} onChange={handleChange}
                    placeholder="15 Rue de la Santé, Tunis" className="input-navin pl-9" />
                </div>
              </div>
            </div>
          </div>

          {/* Informations médicales */}
          <div className="card-navin">
            <h2 className="font-bold text-navin-dark text-base mb-5">Informations médicales</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-navin">Groupe sanguin</label>
                  <div className="relative">
                    <HeartPulse size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <select name="groupeSanguin" value={form.groupeSanguin} onChange={handleChange}
                      className="select-navin pl-9">
                      <option value="">Sélectionner...</option>
                      {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label-navin">Statut de suivi</label>
                  <div className="relative">
                    <Activity size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <select name="statut" value={form.statut} onChange={handleChange}
                      className="select-navin pl-9">
                      <option value="Suivi régulier">Suivi régulier</option>
                      <option value="À surveiller">À surveiller</option>
                      <option value="Suivi urgent">Suivi urgent</option>
                    </select>
                  </div>
                </div>
              </div>
              <div>
                <label className="label-navin">Antécédents médicaux</label>
                <textarea name="antecedents" value={form.antecedents} onChange={handleChange}
                  placeholder="Diabète, hypertension, allergies..." rows={3}
                  className="input-navin resize-none" />
              </div>
            </div>
          </div>

          {/* Documents médicaux */}
          <div className="card-navin">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="font-bold text-navin-dark text-base">Documents médicaux</h2>
                <p className="text-xs text-slate-400 mt-0.5">Analyses, IRM, rapports, ordonnances...</p>
              </div>
              <div className="relative">
                <button type="button" onClick={() => setShowDocPanel(!showDocPanel)}
                  className="btn-navin flex items-center gap-2 text-sm py-2">
                  <Plus size={15} /> Ajouter un document
                </button>

                {showDocPanel && (
                  <div className="absolute top-12 right-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-5 w-72">
                    <div className="flex items-center justify-between mb-4">
                      <p className="font-bold text-navin-dark text-sm">Type de document</p>
                      <button type="button" onClick={() => setShowDocPanel(false)}
                        className="text-slate-400 hover:text-slate-600">
                        <X size={16} />
                      </button>
                    </div>
                    <div className="space-y-2 mb-4">
                      {DOC_TYPES.map((dt) => (
                        <button key={dt.label} type="button" onClick={() => setPendingType(dt.label)}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                            pendingType === dt.label
                              ? "bg-navin-primary text-white border-navin-primary"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:border-navin-primary hover:text-navin-primary"
                          }`}>
                          {dt.icon} {dt.label}
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => fileInputRef.current?.click()}
                      className="btn-navin w-full justify-center text-sm py-2.5 flex items-center gap-2">
                      <Upload size={15} /> Choisir un fichier
                    </button>
                    <input ref={fileInputRef} type="file" className="hidden"
                      accept=".pdf,.jpg,.jpeg,.png,.txt"
                      onChange={handleFileSelect} />
                  </div>
                )}
              </div>
            </div>

            {docs.length === 0 ? (
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center">
                <Upload size={24} className="text-slate-300 mx-auto mb-2" />
                <p className="text-slate-400 text-sm">Aucun document ajouté</p>
                <p className="text-slate-300 text-xs mt-1">PDF, JPG, PNG acceptés</p>
              </div>
            ) : (
              <div className="space-y-2">
                {docs.map((doc) => {
                  const docType = DOC_TYPES.find((d) => d.label === doc.type);
                  return (
                    <div key={doc.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-navin-light border border-slate-100">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center flex-shrink-0 text-navin-primary shadow-sm">
                          {docType?.icon}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-navin-primary">{doc.type}</p>
                          <p className="text-xs text-slate-500 truncate">{doc.name}</p>
                        </div>
                      </div>
                      <button type="button" onClick={() => removeDoc(doc.id)}
                        className="text-slate-400 hover:text-red-500 transition-colors flex-shrink-0">
                        <X size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button type="submit" disabled={saving}
              className={`btn-navin flex items-center gap-2 ${saving ? "opacity-50 cursor-not-allowed" : ""}`}>
              <Save size={16} />
              {saving ? "Enregistrement..." : "Enregistrer le patient"}
            </button>
            <button type="button" onClick={() => router.push("/medecin/patients")}
              className="btn-navin-outline">
              Annuler
            </button>
          </div>

        </form>
      </main>

      <MessagesPanel />
    </div>
  );
}