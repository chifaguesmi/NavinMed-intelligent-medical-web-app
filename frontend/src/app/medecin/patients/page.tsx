"use client";

import documentService from "@/services/documentService";
import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import docteurService from "@/services/docteurService";
import { authService } from "@/services/auth.service";
import api from "@/lib/api";
import {
  Search, UserPlus, Share2,
  Filter, X, FileText, Send, CheckCircle2,
  User, Trash2, Pencil, AlertTriangle, Calendar, Phone, Mail,
} from "lucide-react";

type FollowUpTone = "success" | "warning" | "danger";
type DocType = "Analyse" | "IRM" | "Rapport médical" | "Ordonnance" | "Autre";
type MedicalDoc = { id: string; type: DocType; name: string; url?: string };

type Patient = {
  id: string; name: string; age: number; diagnostic: string;
  lastVisit: string; followUpStatus: string; followUpTone: FollowUpTone;
  docs: MedicalDoc[]; note: string;
  nom?: string; prenom?: string; email?: string; numero_telephone?: string;
  date_naissance?: string; adresse?: string; sexe?: string;
  groupe_sanguin?: string; antecedents?: string;
};

const TONE_BADGE: Record<FollowUpTone, string> = {
  success: "bg-green-100 text-green-700 border border-green-200",
  warning: "bg-orange-100 text-orange-700 border border-orange-200",
  danger:  "bg-red-100 text-red-600 border border-red-200",
};

const TONE_DOT: Record<FollowUpTone, string> = {
  success: "bg-green-500",
  warning: "bg-orange-400",
  danger:  "bg-red-500",
};

// ── Helpers ────────────────────────────────────────────────────────────────────
function formatDate(dateStr?: string) {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("fr-FR", {
      day: "2-digit", month: "short", year: "numeric",
    });
  } catch { return dateStr; }
}

function getInitials(name: string) {
  const parts = name.trim().split(" ");
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

// Couleur d'avatar déterministe selon le nom
const AVATAR_COLORS = [
  "bg-[#1B3A6B]", "bg-[#2C5282]", "bg-[#2D6A8F]",
  "bg-[#3D7A8A]", "bg-[#4A6FA5]", "bg-[#5C7FA6]", "bg-[#2E6B7F]",
];
function avatarColor(name: string) {
  let n = 0;
  for (const c of name) n += c.charCodeAt(0);
  return AVATAR_COLORS[n % AVATAR_COLORS.length];
}

// ── Generate Patient PDF ───────────────────────────────────────────────────────
async function generatePatientPDF(patient: Patient): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(26, 86, 219);
  doc.rect(0, 0, pageWidth, 35, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18); doc.setFont("helvetica", "bold");
  doc.text("NavinMed", 15, 18);
  doc.setFontSize(10); doc.setFont("helvetica", "normal");
  doc.text("Dossier Patient — Partage confidentiel", 15, 28);
  doc.setTextColor(150, 150, 150); doc.setFontSize(8);
  doc.text(`Généré le ${new Date().toLocaleDateString("fr-FR")}`, pageWidth - 15, 28, { align: "right" });
  let y = 50;
  doc.setTextColor(17, 24, 39); doc.setFontSize(13); doc.setFont("helvetica", "bold");
  doc.text("Informations du patient", 15, y); y += 8;
  doc.setDrawColor(229, 231, 235); doc.line(15, y, pageWidth - 15, y); y += 8;
  const infos = [
    ["Nom complet", patient.name],
    ["Âge", `${patient.age} ans`],
    ["Date de naissance", formatDate(patient.date_naissance)],
    ["Diagnostic / Antécédents", patient.diagnostic],
    ["Statut de suivi", patient.followUpStatus],
  ];
  doc.setFontSize(10);
  infos.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold"); doc.setTextColor(107, 114, 128);
    doc.text(`${label} :`, 15, y);
    doc.setFont("helvetica", "normal"); doc.setTextColor(17, 24, 39);
    const lines = doc.splitTextToSize(value || "—", pageWidth - 80);
    doc.text(lines, 80, y); y += 8 * lines.length;
  });
  doc.setFillColor(248, 250, 252);
  doc.rect(0, doc.internal.pageSize.getHeight() - 15, pageWidth, 15, "F");
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(156, 163, 175);
  doc.text("NavinMed — Document confidentiel", pageWidth / 2, doc.internal.pageSize.getHeight() - 5, { align: "center" });
  return doc.output("blob");
}

async function uploadPatientPDF(patient: Patient): Promise<string> {
  const pdfBlob = await generatePatientPDF(patient);
  const fileName = `share_${patient.name.replace(/\s+/g, "_")}_${Date.now()}.pdf`;
  const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/messages/${fileName}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/pdf", "x-upsert": "true" },
    body: pdfBlob,
  });
  if (!response.ok) throw new Error(`Upload échoué: ${await response.text()}`);
  return `${SUPABASE_URL}/storage/v1/object/public/messages/${fileName}`;
}

// ── Delete Modal ───────────────────────────────────────────────────────────────
function DeletePatientModal({ patient, onClose, onConfirm, deleting }: {
  patient: Patient; onClose: () => void; onConfirm: () => void; deleting: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[440px] p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
              <AlertTriangle size={18} className="text-red-500" />
            </div>
            <h3 className="font-bold text-navin-dark text-base">Supprimer le patient</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
        </div>
        <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 mb-5">
          <p className="text-sm text-red-700 font-medium">
            Supprimer <strong>{patient.name}</strong> ?
          </p>
          <p className="text-xs text-red-500 mt-2">Cette action est <strong>irréversible</strong> — dossier, documents et rendez-vous seront supprimés.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={onConfirm} disabled={deleting}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors disabled:opacity-50">
            {deleting
              ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Suppression...</>
              : <><Trash2 size={15} />Confirmer</>}
          </button>
          <button onClick={onClose} className="btn-navin-outline text-sm">Annuler</button>
        </div>
      </div>
    </div>
  );
}

// ── Edit Modal ─────────────────────────────────────────────────────────────────
function EditPatientModal({ patient, onClose, onSaved }: {
  patient: Patient; onClose: () => void; onSaved: (updated: Partial<Patient>) => void;
}) {
  const [form, setForm] = useState({
    nom: patient.nom || "", prenom: patient.prenom || "",
    email: patient.email || "", numero_telephone: patient.numero_telephone || "",
    date_naissance: patient.date_naissance || "", adresse: patient.adresse || "",
    sexe: patient.sexe || "", groupe_sanguin: patient.groupe_sanguin || "",
    antecedents: patient.antecedents || patient.diagnostic || "",
    statut: patient.followUpStatus || "Suivi régulier",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nom.trim() || !form.prenom.trim()) { setError("Nom et prénom requis."); return; }
    try {
      setSaving(true); setError("");
      await api.put(`/patients/${patient.id}`, {
        nom: form.nom.trim(), prenom: form.prenom.trim(),
        email: form.email || null, numero_telephone: form.numero_telephone || null,
        date_naissance: form.date_naissance || null, adresse: form.adresse || null,
        sexe: form.sexe || null, groupe_sanguin: form.groupe_sanguin || null,
        antecedents: form.antecedents || null, statut: form.statut || null,
      });
      const tone: FollowUpTone =
        form.statut === "Suivi urgent" ? "danger"
        : form.statut === "À surveiller" ? "warning" : "success";
      onSaved({
        nom: form.nom, prenom: form.prenom, name: `${form.prenom} ${form.nom}`,
        email: form.email, numero_telephone: form.numero_telephone,
        date_naissance: form.date_naissance, adresse: form.adresse,
        sexe: form.sexe, groupe_sanguin: form.groupe_sanguin,
        antecedents: form.antecedents, diagnostic: form.antecedents,
        followUpStatus: form.statut, followUpTone: tone,
        age: form.date_naissance
          ? new Date().getFullYear() - new Date(form.date_naissance).getFullYear()
          : patient.age,
      });
      onClose();
    } catch { setError("Erreur lors de la sauvegarde. Réessayez."); }
    finally { setSaving(false); }
  };

  const inp = "input-navin text-sm w-full";
  const lbl = "label-navin";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[560px] max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-bold text-navin-dark text-base">Modifier le patient</h3>
            <p className="text-xs text-slate-400 mt-0.5">{patient.name}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={lbl}>Prénom *</label>
              <input type="text" className={inp} value={form.prenom} onChange={(e) => set("prenom", e.target.value)} /></div>
            <div><label className={lbl}>Nom *</label>
              <input type="text" className={inp} value={form.nom} onChange={(e) => set("nom", e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={lbl}>Email</label>
              <input type="email" className={inp} value={form.email} onChange={(e) => set("email", e.target.value)} /></div>
            <div><label className={lbl}>Téléphone</label>
              <input type="text" className={inp} value={form.numero_telephone} onChange={(e) => set("numero_telephone", e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={lbl}>Date de naissance</label>
              <input type="date" className={inp} value={form.date_naissance} onChange={(e) => set("date_naissance", e.target.value)} /></div>
            <div><label className={lbl}>Sexe</label>
              <select className="select-navin text-sm w-full" value={form.sexe} onChange={(e) => set("sexe", e.target.value)}>
                <option value="">Non précisé</option>
                <option value="Homme">Homme</option>
                <option value="Femme">Femme</option>
              </select></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={lbl}>Groupe sanguin</label>
              <select className="select-navin text-sm w-full" value={form.groupe_sanguin} onChange={(e) => set("groupe_sanguin", e.target.value)}>
                <option value="">Non précisé</option>
                {["A+","A-","B+","B-","AB+","AB-","O+","O-"].map((g) => <option key={g} value={g}>{g}</option>)}
              </select></div>
            <div><label className={lbl}>Statut de suivi</label>
              <select className="select-navin text-sm w-full" value={form.statut} onChange={(e) => set("statut", e.target.value)}>
                <option value="Suivi régulier">Suivi régulier</option>
                <option value="À surveiller">À surveiller</option>
                <option value="Suivi urgent">Suivi urgent</option>
                <option value="Nouveau patient">Nouveau patient</option>
              </select></div>
          </div>
          <div><label className={lbl}>Adresse</label>
            <input type="text" className={inp} value={form.adresse} onChange={(e) => set("adresse", e.target.value)} /></div>
          <div><label className={lbl}>Antécédents / Diagnostic</label>
            <textarea rows={3} className="input-navin text-sm w-full resize-none" value={form.antecedents}
              onChange={(e) => set("antecedents", e.target.value)} /></div>
          {error && <p className="text-xs text-red-500 flex items-center gap-1"><X size={11} />{error}</p>}
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn-navin flex items-center gap-2 text-sm disabled:opacity-50">
              {saving
                ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Sauvegarde...</>
                : <><CheckCircle2 size={15} />Enregistrer</>}
            </button>
            <button type="button" onClick={onClose} className="btn-navin-outline text-sm">Annuler</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Share Panel ────────────────────────────────────────────────────────────────
function SharePanel({ patient, onClose, onShared }: {
  patient: Patient; onClose: () => void; onShared: () => void;
}) {
  const [doctors, setDoctors] = useState<{ id: string; nom: string; prenom: string; specialite: string }[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState<"select" | "generating" | "sending">("select");

  useEffect(() => {
    const load = async () => {
      try {
        const data = await docteurService.getAllDocteurs();
        const user = authService.getCurrentUser();
        const myId = user?.user_id || user?.id;
        const items = Array.isArray(data) ? data : data?.items || [];
        setDoctors(items.filter((d: any) => d.id !== myId));
      } catch (err) { console.error(err); }
    };
    load();
  }, []);

  const handleSend = async () => {
    if (!selectedDoctorId) return;
    setSending(true); setError("");
    try {
      const user = authService.getCurrentUser();
      const senderId = user?.user_id || user?.id;
      if (!senderId) throw new Error("Session expirée");
      setStep("generating");
      const pdfUrl = await uploadPatientPDF(patient);
      setStep("sending");
      const message = `📋 Partage de dossier patient\n\n👤 Patient : ${patient.name}\n\n📄 Rapport PDF : ${pdfUrl}`;
      const wsToken = localStorage.getItem("auth_token") || "";
      const wsBase = process.env.NEXT_PUBLIC_WS_URL || "ws://127.0.0.1:8000";
      const ws = new WebSocket(`${wsBase}/api/v1/messages/ws/${senderId}?token=${encodeURIComponent(wsToken)}`);
      await new Promise<void>((resolve, reject) => {
        ws.onopen = () => { ws.send(JSON.stringify({ recipient_id: selectedDoctorId, content: message })); setTimeout(() => { ws.close(); resolve(); }, 500); };
        ws.onerror = () => reject(new Error("Erreur WebSocket"));
      });
      setSent(true);
      setTimeout(() => { onShared(); onClose(); }, 1500);
    } catch {
      setError("Erreur lors de l'envoi. Réessayez.");
      setStep("select");
    } finally { setSending(false); }
  };

  const stepLabel = step === "generating" ? "Génération du PDF..." : step === "sending" ? "Envoi en cours..." : "Envoyer le dossier";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[480px] p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-bold text-navin-dark text-base">Partager le dossier</h3>
            <p className="text-xs text-slate-400 mt-0.5">{patient.name} · {patient.diagnostic}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
        </div>
        <div className="mb-4 p-4 rounded-xl bg-navin-light border border-navin-primary/20 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-navin-primary flex items-center justify-center flex-shrink-0">
            <FileText size={18} className="text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-navin-dark">Dossier PDF — {patient.name}</p>
            <p className="text-xs text-slate-500 mt-0.5">Snapshot : infos patient, diagnostic</p>
          </div>
        </div>
        <div className="mb-5">
          <label className="label-navin">Choisir un médecin destinataire</label>
          {doctors.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 animate-pulse">Chargement...</p>
          ) : (
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {doctors.map((doc) => (
                <button key={doc.id} onClick={() => setSelectedDoctorId(doc.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${selectedDoctorId === doc.id ? "bg-navin-primary text-white border-navin-primary" : "bg-slate-50 text-slate-700 border-slate-200 hover:border-navin-primary"}`}>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${selectedDoctorId === doc.id ? "bg-white/20" : "bg-navin-light"}`}>
                    <User size={13} className={selectedDoctorId === doc.id ? "text-white" : "text-navin-primary"} />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold">Dr. {doc.prenom} {doc.nom}</p>
                    <p className={`text-xs ${selectedDoctorId === doc.id ? "text-white/70" : "text-slate-400"}`}>{doc.specialite || "Médecin"}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        {error && <p className="text-xs text-red-500 mb-3 flex items-center gap-1"><X size={11} />{error}</p>}
        <div className="flex items-center gap-3">
          <button onClick={handleSend} disabled={!selectedDoctorId || sent || sending}
            className="btn-navin flex items-center gap-2 text-sm py-2.5 disabled:opacity-50">
            {sent ? <><CheckCircle2 size={15} />Envoyé !</> : sending
              ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />{stepLabel}</>
              : <><Send size={15} />{stepLabel}</>}
          </button>
          <button onClick={onClose} className="btn-navin-outline text-sm py-2.5">Annuler</button>
        </div>
      </div>
    </div>
  );
}

// ── Patient Card ───────────────────────────────────────────────────────────────
function PatientCard({ patient, onOpenShare, onOpenEdit, onDelete }: {
  patient: Patient;
  onOpenShare: () => void;
  onOpenEdit: () => void;
  onDelete: () => void;
}) {
  const initials = getInitials(patient.name);
  const color = avatarColor(patient.name);

  return (
    <div className="card-navin p-0 overflow-hidden hover:shadow-md transition-shadow">
      <div className="px-5 py-4 flex items-center gap-4">

        {/* Avatar */}
        <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center flex-shrink-0`}>
          <span className="text-white font-bold text-sm">{initials}</span>
        </div>

        {/* Infos principales */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Link
              href={`/medecin/patients/${patient.id}`}
              className="font-bold text-slate-800 hover:text-navin-primary transition-colors text-sm"
            >
              {patient.name}
            </Link>
            {/* Badge statut */}
            <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${TONE_BADGE[patient.followUpTone]}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${TONE_DOT[patient.followUpTone]}`} />
              {patient.followUpStatus}
            </span>
          </div>

          {/* Métadonnées */}
          <div className="flex items-center gap-4 flex-wrap">
            {/* ✅ Date de naissance */}
            {patient.date_naissance && (
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Calendar size={11} className="text-slate-400" />
                {formatDate(patient.date_naissance)}
              </span>
            )}

            {/* Téléphone */}
            {patient.numero_telephone && (
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Phone size={11} className="text-slate-400" />
                {patient.numero_telephone}
              </span>
            )}

            {/* Email */}
            {patient.email && (
              <span className="text-xs text-slate-500 flex items-center gap-1 truncate max-w-[160px]">
                <Mail size={11} className="text-slate-400" />
                {patient.email}
              </span>
            )}
          </div>

          {/* Diagnostic */}
          {patient.diagnostic && patient.diagnostic !== "À déterminer" && (
            <p className="text-xs text-slate-400 mt-1 truncate">
              {patient.diagnostic}
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Partager — même taille que les autres boutons */}
          <button
            onClick={onOpenShare}
            title="Partager le dossier"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-500 hover:border-navin-primary hover:text-navin-primary hover:bg-navin-light text-xs font-semibold transition-all"
          >
            <Share2 size={13} /> Partager
          </button>

          {/* Modifier */}
          <button
            onClick={onOpenEdit}
            title="Modifier le patient"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-500 hover:border-navin-primary hover:text-navin-primary hover:bg-navin-light text-xs font-semibold transition-all"
          >
            <Pencil size={13} /> Modifier
          </button>

          {/* Supprimer */}
          <button
            onClick={onDelete}
            title="Supprimer le patient"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 text-red-400 hover:bg-red-50 hover:text-red-600 text-xs font-semibold transition-all"
          >
            <Trash2 size={13} /> Supprimer
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function MesPatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FollowUpTone | "all">("all");
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [pendingTone, setPendingTone] = useState<FollowUpTone | "all">("all");
  const [sharePatient, setSharePatient] = useState<Patient | null>(null);
  const [editPatient, setEditPatient] = useState<Patient | null>(null);
  const [deletePatient, setDeletePatient] = useState<Patient | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [sharedToast, setSharedToast] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [deletedToast, setDeletedToast] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPatients = async () => {
      try {
        const user = authService.getCurrentUser();
        const docteurId = user?.user_id || user?.id;
        if (!docteurId) return;
        const response = await docteurService.getPatients(docteurId);
        const data = Array.isArray(response) ? response : response?.items || [];

        const mappedPatients: Patient[] = data.map((p: any) => {
          const patientId = String(p.id || p.user_id || "");
          const statut = p.statut || "Suivi régulier";
          const tone: FollowUpTone =
            statut === "Suivi urgent" ? "danger"
            : statut === "À surveiller" ? "warning" : "success";
          return {
            id: patientId,
            name: `${p.prenom || ""} ${p.nom || ""}`.trim() || "Patient",
            nom: p.nom || "", prenom: p.prenom || "",
            email: p.email || "", numero_telephone: p.numero_telephone || "",
            date_naissance: p.date_naissance || "", adresse: p.adresse || "",
            sexe: p.sexe || "", groupe_sanguin: p.groupe_sanguin || "",
            antecedents: p.antecedents || "",
            age: p.age || (p.date_naissance
              ? new Date().getFullYear() - new Date(p.date_naissance).getFullYear() : 0),
            diagnostic: p.antecedents || p.diagnostic || "À déterminer",
            lastVisit: p.derniere_visite || "--",
            followUpStatus: statut, followUpTone: tone,
            docs: [], note: "",
          };
        });
        setPatients(mappedPatients);
      } catch (error) {
        console.error("Erreur chargement patients:", error);
      } finally {
        setLoading(false);
      }
    };
    loadPatients();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return patients.filter((p) => {
      const matchesQuery = !q || p.name.toLowerCase().includes(q) ||
        p.diagnostic.toLowerCase().includes(q) || String(p.age).includes(q);
      const matchesTone = activeFilter === "all" || p.followUpTone === activeFilter;
      return matchesQuery && matchesTone;
    });
  }, [query, activeFilter, patients]);

  const handleDeletePatient = async () => {
    if (!deletePatient) return;
    try {
      setDeleting(true);
      await api.delete(`/patients/${deletePatient.id}`);
      setPatients((prev) => prev.filter((p) => p.id !== deletePatient.id));
      setDeletePatient(null);
      setDeletedToast(true);
      setTimeout(() => setDeletedToast(false), 3000);
    } catch (err) { console.error("Erreur suppression patient:", err); }
    finally { setDeleting(false); }
  };

  const handleSaveEdit = (patientId: string, updated: Partial<Patient>) => {
    setPatients((prev) => prev.map((p) => p.id === patientId ? { ...p, ...updated } : p));
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  const handleShared = () => {
    setSharedToast(true);
    setTimeout(() => setSharedToast(false), 3000);
  };

  // Compteurs par statut
  const counts = useMemo(() => ({
    total: patients.length,
    urgent: patients.filter((p) => p.followUpTone === "danger").length,
    surveiller: patients.filter((p) => p.followUpTone === "warning").length,
    regulier: patients.filter((p) => p.followUpTone === "success").length,
  }), [patients]);

  const FILTER_OPTIONS = [
    { label: "Suivi régulier", tone: "success" as FollowUpTone, active: "bg-green-500 text-white border-green-500", inactive: "bg-green-50 text-green-700 border-green-200 hover:border-green-400" },
    { label: "À surveiller",   tone: "warning" as FollowUpTone, active: "bg-orange-400 text-white border-orange-400", inactive: "bg-orange-50 text-orange-700 border-orange-200 hover:border-orange-400" },
    { label: "Suivi urgent",   tone: "danger"  as FollowUpTone, active: "bg-red-500 text-white border-red-500",     inactive: "bg-red-50 text-red-600 border-red-200 hover:border-red-400" },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="ml-60 flex-1 p-8">

        {/* Toasts */}
        {sharedToast && (
          <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border bg-green-50 border-green-200 text-green-800">
            <CheckCircle2 className="text-green-500 w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">Dossier PDF partagé avec succès !</p>
          </div>
        )}
        {savedToast && (
          <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border bg-blue-50 border-blue-200 text-blue-800">
            <CheckCircle2 className="text-blue-500 w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">Informations mises à jour !</p>
          </div>
        )}
        {deletedToast && (
          <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border bg-red-50 border-red-200 text-red-800">
            <Trash2 className="text-red-500 w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">Patient supprimé.</p>
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navin-dark">Gestion des Patients</h1>
            <p className="text-slate-400 text-sm mt-0.5">
              {loading ? "Chargement…" : `${counts.total} patient${counts.total !== 1 ? "s" : ""} au total`}
            </p>
          </div>
          <NotificationPanel />
        </div>

        {/* Statistiques rapides */}
        {!loading && (
          <div className="grid grid-cols-4 gap-4 mb-6">
            {[
              { label: "Total", value: counts.total, color: "text-navin-primary", bg: "bg-navin-light border-navin-primary/20" },
              { label: "Suivi régulier", value: counts.regulier, color: "text-green-600", bg: "bg-green-50 border-green-200" },
              { label: "À surveiller", value: counts.surveiller, color: "text-orange-600", bg: "bg-orange-50 border-orange-200" },
              { label: "Suivi urgent", value: counts.urgent, color: "text-red-600", bg: "bg-red-50 border-red-200" },
            ].map((s) => (
              <div key={s.label} className={`rounded-2xl border px-5 py-4 ${s.bg}`}>
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Barre recherche + filtres */}
        <div className="card-navin bg-white border border-slate-100 mb-5">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Rechercher par nom, diagnostic…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="input-navin pl-9 text-sm"
              />
            </div>

            {/* Filtre statut */}
            <div className="relative">
              <button
                onClick={() => { setShowFilterPanel(!showFilterPanel); setPendingTone(activeFilter); }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${showFilterPanel || activeFilter !== "all"
                  ? "bg-navin-primary text-white" : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"}`}
              >
                <Filter size={14} />
                {activeFilter === "all" ? "Filtrer" : FILTER_OPTIONS.find((o) => o.tone === activeFilter)?.label}
              </button>

              {showFilterPanel && (
                <div className="absolute top-12 left-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-5 w-56">
                  <div className="flex items-center justify-between mb-4">
                    <p className="font-bold text-navin-dark text-sm">Statut</p>
                    <button onClick={() => setShowFilterPanel(false)} className="text-slate-400 hover:text-slate-600"><X size={16} /></button>
                  </div>
                  <div className="space-y-2 mb-4">
                    {FILTER_OPTIONS.map((opt) => (
                      <button key={opt.tone} onClick={() => setPendingTone(opt.tone)}
                        className={`w-full text-left px-3 py-2 rounded-xl border text-sm font-medium transition-all ${pendingTone === opt.tone ? opt.active : opt.inactive}`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => { setActiveFilter(pendingTone); setShowFilterPanel(false); }}
                    className="btn-navin w-full justify-center text-sm py-2">Confirmer</button>
                </div>
              )}
            </div>

            {/* Reset filtre */}
            {activeFilter !== "all" && (
              <button
                onClick={() => { setActiveFilter("all"); setPendingTone("all"); }}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-500 border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <X size={13} /> Réinitialiser
              </button>
            )}

            <Link href="/medecin/patients/ajouter" className="btn-navin flex items-center gap-2 flex-shrink-0">
              <UserPlus size={16} /> Ajouter un patient
            </Link>
          </div>
        </div>

        {/* Liste */}
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm text-slate-500">
            {filtered.length} patient{filtered.length !== 1 ? "s" : ""}
            {activeFilter !== "all" && ` · ${FILTER_OPTIONS.find((o) => o.tone === activeFilter)?.label}`}
            {query && ` · "${query}"`}
          </p>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-navin p-5 animate-pulse">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-slate-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-slate-200 rounded w-40" />
                    <div className="h-2.5 bg-slate-100 rounded w-64" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((p) => (
              <PatientCard
                key={p.id}
                patient={p}
                onOpenShare={() => setSharePatient(p)}
                onOpenEdit={() => setEditPatient(p)}
                onDelete={() => setDeletePatient(p)}
              />
            ))}
            {filtered.length === 0 && (
              <div className="card-navin text-center text-slate-400 py-16">
                <User size={32} className="mx-auto mb-3 text-slate-300" />
                <p className="font-medium">Aucun patient trouvé</p>
                <p className="text-xs mt-1">Modifiez votre recherche ou ajoutez un patient.</p>
              </div>
            )}
          </div>
        )}
      </main>

      <MessagesPanel />

      {sharePatient && (
        <SharePanel patient={sharePatient} onClose={() => setSharePatient(null)} onShared={handleShared} />
      )}
      {editPatient && (
        <EditPatientModal
          patient={patients.find((p) => p.id === editPatient.id)!}
          onClose={() => setEditPatient(null)}
          onSaved={(updated) => handleSaveEdit(editPatient.id, updated)}
        />
      )}
      {deletePatient && (
        <DeletePatientModal
          patient={deletePatient}
          onClose={() => setDeletePatient(null)}
          onConfirm={handleDeletePatient}
          deleting={deleting}
        />
      )}
    </div>
  );
}