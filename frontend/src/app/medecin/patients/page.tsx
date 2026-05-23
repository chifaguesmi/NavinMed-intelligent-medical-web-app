"use client";

import documentService from "@/services/documentService";
import { useMemo, useRef, useState, useEffect } from "react";
import Link from "next/link";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import MessagesPanel from "@/components/ui/MessagesPanel";
import docteurService from "@/services/docteurService";
import { authService } from "@/services/auth.service";
import api from "@/lib/api";
import {
  Search, UserPlus, Share2, StickyNote,
  Filter, X, FlaskConical, ScanLine, ClipboardList,
  FileText, Plus, Upload, Send, CheckCircle2, User, Trash2, Pencil, AlertTriangle
} from "lucide-react";

type FollowUpTone = "success" | "warning" | "danger";
type DocType = "Analyse" | "IRM" | "Rapport médical" | "Ordonnance" | "Autre";
type MedicalDoc = { id: string; type: DocType; name: string; url?: string; };
type Patient = {
  id: string; name: string; age: number; diagnostic: string;
  lastVisit: string; followUpStatus: string; followUpTone: FollowUpTone;
  docs: MedicalDoc[]; note: string;
  nom?: string; prenom?: string; email?: string; numero_telephone?: string;
  date_naissance?: string; adresse?: string; sexe?: string;
  groupe_sanguin?: string; antecedents?: string;
};

const DOC_TYPES: { label: DocType; icon: React.ReactNode }[] = [
  { label: "Analyse", icon: <FlaskConical size={14} /> },
  { label: "IRM", icon: <ScanLine size={14} /> },
  { label: "Rapport médical", icon: <ClipboardList size={14} /> },
  { label: "Ordonnance", icon: <FileText size={14} /> },
  { label: "Autre", icon: <FileText size={14} /> },
];

const DOC_COLORS: Record<DocType, string> = {
  "Analyse": "bg-blue-50 text-blue-700 border-blue-200",
  "IRM": "bg-purple-50 text-purple-700 border-purple-200",
  "Rapport médical": "bg-navin-light text-navin-primary border-navin-primary/20",
  "Ordonnance": "bg-green-50 text-green-700 border-green-200",
  "Autre": "bg-slate-50 text-slate-600 border-slate-200",
};

const DOC_ICONS: Record<DocType, React.ReactNode> = {
  "Analyse": <FlaskConical size={14} />,
  "IRM": <ScanLine size={14} />,
  "Rapport médical": <ClipboardList size={14} />,
  "Ordonnance": <FileText size={14} />,
  "Autre": <FileText size={14} />,
};

const TONE_BADGE: Record<FollowUpTone, string> = {
  success: "bg-green-500 text-white",
  warning: "bg-orange-400 text-white",
  danger: "bg-red-500 text-white",
};

// ─── Generate Patient PDF ─────────────────────────────────────────────────────
async function generatePatientPDF(patient: Patient): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(26, 86, 219);
  doc.rect(0, 0, pageWidth, 35, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("NavinMed", 15, 18);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Dossier Patient — Partage confidentiel", 15, 28);
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(8);
  doc.text(`Généré le ${new Date().toLocaleDateString("fr-FR")} à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`, pageWidth - 15, 28, { align: "right" });
  let y = 50;
  doc.setTextColor(17, 24, 39);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("Informations du patient", 15, y);
  y += 8;
  doc.setDrawColor(229, 231, 235);
  doc.line(15, y, pageWidth - 15, y);
  y += 8;
  const infos = [
    ["Nom complet", patient.name],
    ["Âge", `${patient.age} ans`],
    ["Diagnostic / Antécédents", patient.diagnostic],
    ["Statut de suivi", patient.followUpStatus],
    ["Dernière visite", patient.lastVisit],
  ];
  doc.setFontSize(10);
  infos.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(107, 114, 128);
    doc.text(`${label} :`, 15, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(17, 24, 39);
    const lines = doc.splitTextToSize(value || "—", pageWidth - 80);
    doc.text(lines, 80, y);
    y += 8 * lines.length;
  });
  if (patient.note) {
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(17, 24, 39);
    doc.text("Notes cliniques", 15, y);
    y += 6;
    doc.setDrawColor(229, 231, 235);
    doc.line(15, y, pageWidth - 15, y);
    y += 8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(55, 65, 81);
    const noteLines = doc.splitTextToSize(patient.note, pageWidth - 30);
    doc.text(noteLines, 15, y);
    y += 8 * noteLines.length;
  }
  if (patient.docs.length > 0) {
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(17, 24, 39);
    doc.text(`Documents médicaux (${patient.docs.length})`, 15, y);
    y += 6;
    doc.setDrawColor(229, 231, 235);
    doc.line(15, y, pageWidth - 15, y);
    y += 8;
    patient.docs.forEach((d, index) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(55, 65, 81);
      doc.text(`${index + 1}. ${d.type}`, 15, y);
      if (d.url) {
        y += 5;
        doc.setFont("helvetica", "normal");
        doc.setTextColor(26, 86, 219);
        doc.textWithLink("   Voir le document →", 15, y, { url: d.url });
        doc.setTextColor(55, 65, 81);
      }
      y += 8;
    });
  }
  doc.setFillColor(248, 250, 252);
  doc.rect(0, doc.internal.pageSize.getHeight() - 15, pageWidth, 15, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(156, 163, 175);
  doc.text("NavinMed — Plateforme médicale intelligente — Document confidentiel", pageWidth / 2, doc.internal.pageSize.getHeight() - 5, { align: "center" });
  return doc.output("blob");
}

async function uploadPatientPDF(patient: Patient): Promise<string> {
  const pdfBlob = await generatePatientPDF(patient);
  const fileName = `share_${patient.name.replace(/\s+/g, "_")}_${Date.now()}.pdf`;
  const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/messages/${fileName}`, {
    method: "PUT",
    headers: { "Authorization": `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/pdf", "x-upsert": "true" },
    body: pdfBlob,
  });
  if (!response.ok) throw new Error(`Upload échoué: ${await response.text()}`);
  return `${SUPABASE_URL}/storage/v1/object/public/messages/${fileName}`;
}

// ─── Delete Patient Modal ─────────────────────────────────────────────────────
function DeletePatientModal({ patient, onClose, onConfirm, deleting }: {
  patient: Patient;
  onClose: () => void;
  onConfirm: () => void;
  deleting: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[440px] p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center flex-shrink-0">
              <AlertTriangle size={18} className="text-red-500" />
            </div>
            <h3 className="font-bold text-navin-dark text-base">Supprimer le patient</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 mb-5">
          <p className="text-sm text-red-700 font-medium">
            Êtes-vous sûr de vouloir supprimer <strong>{patient.name}</strong> ?
          </p>
          <p className="text-xs text-red-500 mt-2 leading-relaxed">
            Cette action est <strong>irréversible</strong>. Les éléments suivants seront supprimés définitivement :
          </p>
          <ul className="text-xs text-red-500 mt-1 ml-3 space-y-0.5 list-disc">
            <li>Dossier médical et consultations</li>
            <li>Documents et ordonnances</li>
            <li>Rendez-vous associés</li>
            <li>Toutes les données du patient</li>
          </ul>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {deleting ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Suppression...</>
            ) : (
              <><Trash2 size={15} /> Confirmer la suppression</>
            )}
          </button>
          <button onClick={onClose} className="btn-navin-outline text-sm">Annuler</button>
        </div>
      </div>
    </div>
  );
}

// ─── Edit Patient Modal ───────────────────────────────────────────────────────
function EditPatientModal({ patient, onClose, onSaved }: {
  patient: Patient;
  onClose: () => void;
  onSaved: (updated: Partial<Patient>) => void;
}) {
  const [form, setForm] = useState({
    nom: patient.nom || patient.name.split(" ").slice(1).join(" ") || "",
    prenom: patient.prenom || patient.name.split(" ")[0] || "",
    email: patient.email || "",
    numero_telephone: patient.numero_telephone || "",
    date_naissance: patient.date_naissance || "",
    adresse: patient.adresse || "",
    sexe: patient.sexe || "",
    groupe_sanguin: patient.groupe_sanguin || "",
    antecedents: patient.antecedents || patient.diagnostic || "",
    statut: patient.followUpStatus || "Suivi régulier",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nom.trim() || !form.prenom.trim()) {
      setError("Le nom et le prénom sont requis.");
      return;
    }
    try {
      setSaving(true);
      setError("");
      await api.put(`/patients/${patient.id}`, {
        nom: form.nom.trim(),
        prenom: form.prenom.trim(),
        email: form.email || null,
        numero_telephone: form.numero_telephone || null,
        date_naissance: form.date_naissance || null,
        adresse: form.adresse || null,
        sexe: form.sexe || null,
        groupe_sanguin: form.groupe_sanguin || null,
        antecedents: form.antecedents || null,
        statut: form.statut || null,
      });
      const tone: FollowUpTone =
        form.statut === "Suivi urgent" ? "danger"
        : form.statut === "À surveiller" ? "warning"
        : "success";
      onSaved({
        nom: form.nom, prenom: form.prenom,
        name: `${form.prenom} ${form.nom}`,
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
    } catch (err) {
      console.error(err);
      setError("Erreur lors de la sauvegarde. Réessayez.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass = "input-navin text-sm w-full";
  const labelClass = "label-navin";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[560px] max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-bold text-navin-dark text-base">Modifier le patient</h3>
            <p className="text-xs text-slate-400 mt-0.5">{patient.name}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Prénom *</label>
              <input type="text" className={inputClass} value={form.prenom}
                onChange={(e) => handleChange("prenom", e.target.value)} placeholder="Prénom" />
            </div>
            <div>
              <label className={labelClass}>Nom *</label>
              <input type="text" className={inputClass} value={form.nom}
                onChange={(e) => handleChange("nom", e.target.value)} placeholder="Nom" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Email</label>
              <input type="email" className={inputClass} value={form.email}
                onChange={(e) => handleChange("email", e.target.value)} placeholder="email@example.com" />
            </div>
            <div>
              <label className={labelClass}>Téléphone</label>
              <input type="text" className={inputClass} value={form.numero_telephone}
                onChange={(e) => handleChange("numero_telephone", e.target.value)} placeholder="+216 XX XXX XXX" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Date de naissance</label>
              <input type="date" className={inputClass} value={form.date_naissance}
                onChange={(e) => handleChange("date_naissance", e.target.value)} />
            </div>
            <div>
              <label className={labelClass}>Sexe</label>
              <select className="select-navin text-sm w-full" value={form.sexe}
                onChange={(e) => handleChange("sexe", e.target.value)}>
                <option value="">Non précisé</option>
                <option value="Homme">Homme</option>
                <option value="Femme">Femme</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Groupe sanguin</label>
              <select className="select-navin text-sm w-full" value={form.groupe_sanguin}
                onChange={(e) => handleChange("groupe_sanguin", e.target.value)}>
                <option value="">Non précisé</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Statut de suivi</label>
              <select className="select-navin text-sm w-full" value={form.statut}
                onChange={(e) => handleChange("statut", e.target.value)}>
                <option value="Suivi régulier">Suivi régulier</option>
                <option value="À surveiller">À surveiller</option>
                <option value="Suivi urgent">Suivi urgent</option>
                <option value="Nouveau patient">Nouveau patient</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Adresse</label>
            <input type="text" className={inputClass} value={form.adresse}
              onChange={(e) => handleChange("adresse", e.target.value)} placeholder="Adresse du patient" />
          </div>
          <div>
            <label className={labelClass}>Antécédents / Diagnostic</label>
            <textarea rows={3} className="input-navin text-sm w-full resize-none" value={form.antecedents}
              onChange={(e) => handleChange("antecedents", e.target.value)}
              placeholder="Antécédents médicaux, diagnostic..." />
          </div>
          {error && (
            <p className="text-xs text-red-500 flex items-center gap-1">
              <X size={11} /> {error}
            </p>
          )}
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn-navin flex items-center gap-2 text-sm disabled:opacity-50">
              {saving
                ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Sauvegarde...</>
                : <><CheckCircle2 size={15} /> Enregistrer</>}
            </button>
            <button type="button" onClick={onClose} className="btn-navin-outline text-sm">Annuler</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Notes Panel ─────────────────────────────────────────────────────────────
function NotesPanel({ patient, onClose, onSave }: {
  patient: Patient; onClose: () => void; onSave: (note: string) => void;
}) {
  const [note, setNote] = useState(patient.note);
  const [saved, setSaved] = useState(false);
  const handleSave = () => { onSave(note); setSaved(true); setTimeout(() => setSaved(false), 2000); };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[480px] p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-navin-dark text-base">Notes — {patient.name}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{patient.diagnostic} · {patient.age} ans</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={18} /></button>
        </div>
        <textarea value={note} onChange={(e) => setNote(e.target.value)}
          placeholder="Écrivez vos notes pour ce patient..."
          rows={6} className="input-navin resize-none w-full mb-4" />
        <div className="flex items-center gap-3">
          <button onClick={handleSave} className="btn-navin flex items-center gap-2 text-sm py-2.5">
            {saved ? <CheckCircle2 size={15} /> : <StickyNote size={15} />}
            {saved ? "Enregistré !" : "Enregistrer"}
          </button>
          <button onClick={onClose} className="btn-navin-outline text-sm py-2.5">Fermer</button>
        </div>
      </div>
    </div>
  );
}

// ─── Share Panel ──────────────────────────────────────────────────────────────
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
    } catch (err) {
      setError("Erreur lors de l'envoi. Réessayez.");
      console.error(err);
      setStep("select");
    } finally { setSending(false); }
  };

  const stepLabel = step === "generating" ? "Génération du PDF..." : step === "sending" ? "Envoi en cours..." : "Envoyer le dossier PDF";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[480px] p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-bold text-navin-dark text-base">Partager le dossier</h3>
            <p className="text-xs text-slate-400 mt-0.5">{patient.name} · {patient.diagnostic}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={18} /></button>
        </div>
        <div className="mb-4 p-4 rounded-xl bg-navin-light border border-navin-primary/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-navin-primary flex items-center justify-center flex-shrink-0">
              <FileText size={18} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-navin-dark">Dossier PDF — {patient.name}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Snapshot incluant : infos patient, diagnostic, {patient.docs.length} document(s){patient.note ? ", notes cliniques" : ""}
              </p>
            </div>
          </div>
        </div>
        <div className="mb-5">
          <label className="label-navin">Choisir un médecin destinataire</label>
          {doctors.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 animate-pulse">Chargement des médecins...</p>
          ) : (
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {doctors.map((doc) => (
                <button key={doc.id} onClick={() => setSelectedDoctorId(doc.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${selectedDoctorId === doc.id ? "bg-navin-primary text-white border-navin-primary" : "bg-slate-50 text-slate-700 border-slate-200 hover:border-navin-primary hover:text-navin-primary"}`}>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${selectedDoctorId === doc.id ? "bg-white/20" : "bg-navin-light"}`}>
                    <User size={13} className={selectedDoctorId === doc.id ? "text-white" : "text-navin-primary"} />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-sm">Dr. {doc.prenom} {doc.nom}</p>
                    <p className={`text-xs ${selectedDoctorId === doc.id ? "text-white/70" : "text-slate-400"}`}>{doc.specialite || "Médecin"}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        {error && <p className="text-xs text-red-500 mb-3 flex items-center gap-1"><X size={11} /> {error}</p>}
        <div className="flex items-center gap-3">
          <button onClick={handleSend} disabled={!selectedDoctorId || sent || sending}
            className="btn-navin flex items-center gap-2 text-sm py-2.5 disabled:opacity-50">
            {sent ? <><CheckCircle2 size={15} /> Dossier envoyé !</> : sending ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> {stepLabel}</> : <><Send size={15} /> Envoyer le dossier PDF</>}
          </button>
          <button onClick={onClose} className="btn-navin-outline text-sm py-2.5">Annuler</button>
        </div>
      </div>
    </div>
  );
}

// ─── Add Document Panel ───────────────────────────────────────────────────────
function AddDocPanel({ patientId, onClose, onAdd }: {
  patientId: string; onClose: () => void; onAdd: (doc: MedicalDoc) => void;
}) {
  const [pendingType, setPendingType] = useState<DocType>("Analyse");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setError("");
    try {
      const result = await documentService.uploadDocument(patientId, file.name, pendingType, file);
      onAdd({ id: result.id, type: pendingType, name: result.nom, url: result.fichier_url || undefined });
      onClose();
    } catch (err) { setError("Erreur lors de l'upload. Réessayez."); console.error(err); }
    finally { setUploading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-[380px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-navin-dark text-base">Ajouter un document</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
        </div>
        <p className="text-xs text-slate-400 mb-3">Sélectionnez le type de document</p>
        <div className="space-y-2 mb-5">
          {DOC_TYPES.map((dt) => (
            <button key={dt.label} onClick={() => setPendingType(dt.label)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${pendingType === dt.label ? "bg-navin-primary text-white border-navin-primary" : "bg-slate-50 text-slate-600 border-slate-200 hover:border-navin-primary hover:text-navin-primary"}`}>
              {dt.icon} {dt.label}
            </button>
          ))}
        </div>
        {error && <p className="text-xs text-red-500 mb-3 flex items-center gap-1"><X size={11} /> {error}</p>}
        <button onClick={() => fileInputRef.current?.click()} disabled={uploading}
          className="btn-navin w-full justify-center flex items-center gap-2 text-sm py-2.5 disabled:opacity-50">
          {uploading ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> OCR en cours...</> : <><Upload size={15} /> Choisir un fichier</>}
        </button>
        <input ref={fileInputRef} type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={handleFileSelect} />
        <p className="text-xs text-slate-300 text-center mt-2">PDF, JPG, PNG acceptés — OCR automatique</p>
      </div>
    </div>
  );
}

// ─── Patient Card ─────────────────────────────────────────────────────────────
function PatientCard({ patient, onAddDoc, onDeleteDoc, onOpenNotes, onOpenShare, onOpenEdit, onDelete }: {
  patient: Patient;
  onAddDoc: (doc: MedicalDoc) => void;
  onDeleteDoc: (docId: string) => void;
  onOpenNotes: () => void;
  onOpenShare: () => void;
  onOpenEdit: () => void;
  onDelete: () => void;
}) {
  const [showAddDoc, setShowAddDoc] = useState(false);

  return (
    <>
      <div className="card-navin p-0 overflow-hidden">
        <div className="px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="grid grid-cols-3 gap-8 flex-1">
              <div>
                <p className="text-xs text-slate-400 mb-1">Nom du Patient</p>
                <Link href={`/medecin/patients/${patient.id}`}
                  className="font-bold text-slate-800 hover:text-navin-primary hover:underline transition-colors cursor-pointer">
                  {patient.name}
                </Link>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-1">Âge / Diagnostic</p>
                <p className="font-bold text-slate-800">{patient.age} ans — {patient.diagnostic}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-1">Dernière Visite</p>
                <p className="font-bold text-slate-800">{patient.lastVisit}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {/* Edit Button */}
              <button
                onClick={onOpenEdit}
                title="Modifier le patient"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-500 hover:border-navin-primary hover:text-navin-primary hover:bg-navin-light text-xs font-semibold transition-all"
              >
                <Pencil size={13} /> Modifier
              </button>
              {/* Delete Button */}
              <button
                onClick={onDelete}
                title="Supprimer le patient"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 text-xs font-semibold transition-all"
              >
                <Trash2 size={13} /> Supprimer
              </button>
              <span className={`text-xs font-semibold px-3 py-1.5 rounded-full ${TONE_BADGE[patient.followUpTone]}`}>
                {patient.followUpStatus}
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 px-6 py-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-bold text-slate-700">
              Documents du patient
              <span className="ml-2 text-xs text-slate-400 font-normal">
                {patient.docs.length} document{patient.docs.length !== 1 ? "s" : ""}
              </span>
            </p>
            <button onClick={() => setShowAddDoc(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-navin-primary hover:underline">
              <Plus size={13} /> Ajouter
            </button>
          </div>

          {patient.docs.length === 0 ? (
            <p className="text-xs text-slate-400 italic mb-4">Aucun document ajouté.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 mb-4">
              {patient.docs.map((doc) => (
                <div key={doc.id}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium ${DOC_COLORS[doc.type]}`}>
                  <span className="flex-shrink-0">{DOC_ICONS[doc.type]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{doc.type}</p>
                    {doc.url ? (
                      <a href={doc.url} target="_blank" rel="noopener noreferrer"
                        className="opacity-70 truncate hover:underline cursor-pointer block">Voir le document</a>
                    ) : (
                      <p className="opacity-70 truncate">{doc.name}</p>
                    )}
                  </div>
                  <button onClick={() => onDeleteDoc(doc.id)}
                    className="flex-shrink-0 opacity-50 hover:opacity-100 hover:text-red-500 transition-all ml-1">
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {patient.note && (
            <div className="mb-4 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                <StickyNote size={11} /> Note
              </p>
              <p className="text-xs text-slate-600 line-clamp-2">{patient.note}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button onClick={onOpenShare}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-sm font-medium transition-colors">
              <Share2 size={15} /> Partager avec un collègue
            </button>
            <button onClick={onOpenNotes}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors ${patient.note ? "border-navin-primary text-navin-primary bg-navin-light" : "border-slate-200 hover:bg-slate-50 text-slate-600"}`}>
              <StickyNote size={15} />
              {patient.note ? "Modifier la note" : "Notes"}
            </button>
          </div>
        </div>
      </div>

      {showAddDoc && (
        <AddDocPanel
          patientId={patient.id}
          onClose={() => setShowAddDoc(false)}
          onAdd={(doc) => { onAddDoc(doc); setShowAddDoc(false); }}
        />
      )}
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function MesPatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FollowUpTone | "all">("all");
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [pendingTone, setPendingTone] = useState<FollowUpTone | "all">("all");
  const [notesPatient, setNotesPatient] = useState<Patient | null>(null);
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
        const mappedPatients: Patient[] = await Promise.all(
          data.map(async (p: {
            id?: string; user_id?: string; prenom?: string; nom?: string;
            age?: number; date_naissance?: string; diagnostic?: string;
            derniere_visite?: string; antecedents?: string; statut?: string;
            email?: string; numero_telephone?: string; adresse?: string;
            sexe?: string; groupe_sanguin?: string;
          }) => {
            const patientId = String(p.id || p.user_id || "");
            const statut = p.statut || "Suivi régulier";
            const tone: FollowUpTone =
              statut === "Suivi urgent" ? "danger"
              : statut === "À surveiller" ? "warning"
              : "success";
            let docs: MedicalDoc[] = [];
            try {
              const backendDocs = await documentService.getDocumentsPatient(patientId);
              docs = (Array.isArray(backendDocs) ? backendDocs : []).map((d: {
                id: string; type: string; nom: string; fichier_url?: string;
              }) => ({ id: d.id, type: (d.type as DocType) || "Autre", name: d.nom, url: d.fichier_url || undefined }));
            } catch { docs = []; }
            return {
              id: patientId,
              name: `${p.prenom || ""} ${p.nom || ""}`.trim() || "Patient",
              nom: p.nom || "", prenom: p.prenom || "",
              email: p.email || "", numero_telephone: p.numero_telephone || "",
              date_naissance: p.date_naissance || "", adresse: p.adresse || "",
              sexe: p.sexe || "", groupe_sanguin: p.groupe_sanguin || "",
              antecedents: p.antecedents || "",
              age: p.age || (p.date_naissance ? new Date().getFullYear() - new Date(p.date_naissance).getFullYear() : 0),
              diagnostic: p.antecedents || p.diagnostic || "À déterminer",
              lastVisit: p.derniere_visite || "--",
              followUpStatus: statut, followUpTone: tone,
              docs, note: "",
            };
          })
        );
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
      const matchesTone = activeFilter === "all" ? true : p.followUpTone === activeFilter;
      return matchesQuery && matchesTone;
    });
  }, [query, activeFilter, patients]);

  const handleAddDoc = (patientId: string, doc: MedicalDoc) =>
    setPatients((prev) => prev.map((p) => p.id === patientId ? { ...p, docs: [...p.docs, doc] } : p));

  const handleDeleteDoc = async (patientId: string, docId: string) => {
    try {
      await documentService.deleteDocument(docId);
      setPatients((prev) => prev.map((p) => p.id === patientId ? { ...p, docs: p.docs.filter((d) => d.id !== docId) } : p));
    } catch (err) { console.error("Erreur suppression document:", err); }
  };

  const handleDeletePatient = async () => {
    if (!deletePatient) return;
    try {
      setDeleting(true);
      await api.delete(`/patients/${deletePatient.id}`);
      setPatients((prev) => prev.filter((p) => p.id !== deletePatient.id));
      setDeletePatient(null);
      setDeletedToast(true);
      setTimeout(() => setDeletedToast(false), 3000);
    } catch (err) {
      console.error("Erreur suppression patient:", err);
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveNote = (patientId: string, note: string) =>
    setPatients((prev) => prev.map((p) => p.id === patientId ? { ...p, note } : p));

  const handleSaveEdit = (patientId: string, updated: Partial<Patient>) => {
    setPatients((prev) => prev.map((p) => p.id === patientId ? { ...p, ...updated } : p));
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  const handleShared = () => { setSharedToast(true); setTimeout(() => setSharedToast(false), 3000); };

  const FILTER_OPTIONS: { label: string; tone: FollowUpTone; active: string; inactive: string }[] = [
    { label: "Suivi régulier", tone: "success", active: "bg-green-500 text-white border-green-500", inactive: "bg-green-50 text-green-700 border-green-200 hover:border-green-400" },
    { label: "À surveiller", tone: "warning", active: "bg-orange-400 text-white border-orange-400", inactive: "bg-orange-50 text-orange-700 border-orange-200 hover:border-orange-400" },
    { label: "Suivi urgent", tone: "danger", active: "bg-red-500 text-white border-red-500", inactive: "bg-red-50 text-red-600 border-red-200 hover:border-red-400" },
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
            <p className="text-sm font-medium">Informations du patient mises à jour !</p>
          </div>
        )}
        {deletedToast && (
          <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border bg-red-50 border-red-200 text-red-800">
            <Trash2 className="text-red-500 w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">Patient supprimé avec succès.</p>
          </div>
        )}

        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navin-dark">Gestion des Patients</h1>
            <p className="text-slate-400 text-sm mt-0.5">Gérez les dossiers et informations de vos patients</p>
          </div>
          <NotificationPanel />
        </div>

        <div className="card-navin bg-navin-light border-0 mb-6">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="text" placeholder="Rechercher patient par nom, diagnostic..."
                value={query} onChange={(e) => setQuery(e.target.value)}
                className="input-navin pl-9 text-sm bg-white" />
            </div>
            <div className="relative">
              <button onClick={() => { setShowFilterPanel(!showFilterPanel); setPendingTone(activeFilter); }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${showFilterPanel || activeFilter !== "all" ? "bg-navin-primary text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"}`}>
                <Filter size={14} /> Filtrer
              </button>
              {showFilterPanel && (
                <div className="absolute top-12 left-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-5 w-64">
                  <div className="flex items-center justify-between mb-4">
                    <p className="font-bold text-navin-dark text-sm">Filtrer par statut</p>
                    <button onClick={() => setShowFilterPanel(false)} className="text-slate-400 hover:text-slate-600"><X size={16} /></button>
                  </div>
                  <div className="space-y-2 mb-4">
                    {FILTER_OPTIONS.map((opt) => (
                      <button key={opt.tone} onClick={() => setPendingTone(opt.tone)}
                        className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${pendingTone === opt.tone ? opt.active : opt.inactive}`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => { setActiveFilter(pendingTone); setShowFilterPanel(false); }}
                    className="btn-navin w-full justify-center text-sm py-2.5">Confirmer</button>
                </div>
              )}
            </div>
            <button onClick={() => { setActiveFilter("all"); setPendingTone("all"); setShowFilterPanel(false); }}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${activeFilter === "all" ? "bg-navin-primary text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"}`}>
              All Status
            </button>
            <Link href="/medecin/patients/ajouter" className="btn-navin flex items-center gap-2 flex-shrink-0">
              <UserPlus size={16} /> Ajouter un patient
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-800">
            Liste de vos patients
            <span className="ml-2 text-sm text-slate-400 font-normal">({loading ? "..." : filtered.length})</span>
          </h2>
        </div>

        {loading ? (
          <div className="card-navin text-center text-slate-400 py-12">Chargement des patients...</div>
        ) : (
          <div className="space-y-4">
            {filtered.map((p) => (
              <PatientCard key={p.id} patient={p}
                onAddDoc={(doc) => handleAddDoc(p.id, doc)}
                onDeleteDoc={(docId) => handleDeleteDoc(p.id, docId)}
                onOpenNotes={() => setNotesPatient(p)}
                onOpenShare={() => setSharePatient(p)}
                onOpenEdit={() => setEditPatient(p)}
                onDelete={() => setDeletePatient(p)}
              />
            ))}
            {filtered.length === 0 && (
              <div className="card-navin text-center text-slate-400 py-12">
                Aucun patient ne correspond à votre recherche.
              </div>
            )}
          </div>
        )}
      </main>

      <MessagesPanel />

      {notesPatient && (
        <NotesPanel
          patient={patients.find(p => p.id === notesPatient.id)!}
          onClose={() => setNotesPatient(null)}
          onSave={(note) => handleSaveNote(notesPatient.id, note)}
        />
      )}

      {sharePatient && (
        <SharePanel patient={sharePatient}
          onClose={() => setSharePatient(null)}
          onShared={handleShared}
        />
      )}

      {editPatient && (
        <EditPatientModal
          patient={patients.find(p => p.id === editPatient.id)!}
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