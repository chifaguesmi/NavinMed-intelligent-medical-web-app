'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { CheckCircle2, XCircle, Save, FileText, Hash, Search, User } from 'lucide-react';
import Sidebar from '@/components/layout/Sidebar';
import CustomDatePicker from '@/components/ui/CustomDatePicker';
import docteurService from '@/services/docteurService';
import { authService } from '@/services/auth.service';

type PatientOption = {
  id: string;
  nom: string;
  prenom: string;
  age: number;
};

export default function ModifierConsultationPage() {
  const router = useRouter();
  const params = useParams();
  const consultationId = params?.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<PatientOption | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [date, setDate] = useState<Date | null>(null);
  const [formData, setFormData] = useState({
    patient_nom: '',
    patient_age: '',
    motif: '',
    note: '',
    allergies: '',
  });
  const [toast, setToast] = useState<{ type: 'success' | 'error' | null; message: string }>({
    type: null, message: '',
  });

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast({ type: null, message: '' }), 4000);
  };

  // Load consultation + patients
  useEffect(() => {
    const load = async () => {
      try {
        const user = authService.getCurrentUser();
        const docteurId = user?.user_id || user?.id;
        if (!docteurId || !consultationId) return;

        // Load patients
        const pData = await docteurService.getPatients(docteurId);
        const pItems = Array.isArray(pData) ? pData : pData?.items || [];
        const mappedPatients: PatientOption[] = pItems.map((p: {
          id?: string; nom?: string; prenom?: string; date_naissance?: string;
        }) => ({
          id: String(p.id || ''),
          nom: p.nom || '',
          prenom: p.prenom || '',
          age: p.date_naissance
            ? new Date().getFullYear() - new Date(p.date_naissance).getFullYear()
            : 0,
        }));
        setPatients(mappedPatients);

        // Load all consultations and find the one we need
        const cData = await docteurService.getConsultations(docteurId);
        const cItems = Array.isArray(cData) ? cData : cData?.items || [];
        const consultation = cItems.find((c: { id: string }) => c.id === consultationId);

        if (!consultation) {
          showToast('error', 'Consultation introuvable.');
          return;
        }

        setFormData({
          patient_nom: consultation.patient_nom || '',
          patient_age: consultation.patient_age || '',
          motif: consultation.motif || '',
          note: consultation.note || '',
          allergies: consultation.allergies || '',
        });

        if (consultation.date_consultation) {
          setDate(new Date(consultation.date_consultation));
        }

        // Pre-select patient
        const found = mappedPatients.find((p) =>
          `${p.prenom} ${p.nom}` === consultation.patient_nom
        );
        if (found) {
          setSelectedPatient(found);
          setPatientSearch(`${found.prenom} ${found.nom}`);
        } else {
          setPatientSearch(consultation.patient_nom || '');
        }
      } catch (err) {
        console.error(err);
        showToast('error', 'Erreur lors du chargement.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [consultationId]);

  const filteredPatients = patients.filter((p) => {
    const full = `${p.prenom} ${p.nom}`.toLowerCase();
    return full.includes(patientSearch.toLowerCase());
  });

  const handleSelectPatient = (p: PatientOption) => {
    setSelectedPatient(p);
    setFormData((prev) => ({
      ...prev,
      patient_nom: `${p.prenom} ${p.nom}`,
      patient_age: String(p.age),
    }));
    setPatientSearch(`${p.prenom} ${p.nom}`);
    setShowDropdown(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) { showToast('error', 'Veuillez choisir une date.'); return; }
    if (!formData.motif.trim()) { showToast('error', 'Veuillez entrer le motif.'); return; }

    const user = authService.getCurrentUser();
    const docteurId = user?.user_id || user?.id;
    if (!docteurId) { showToast('error', 'Session expirée.'); return; }

    setSaving(true);
    try {
      await docteurService.updateConsultation(docteurId, consultationId, {
        patient_nom: formData.patient_nom,
        patient_age: formData.patient_age,
        date_consultation: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:00`,
        motif: formData.motif,
        note: formData.note || null,
        allergies: formData.allergies || null,
      });
      showToast('success', 'Consultation modifiée avec succès ! Redirection vers l\'ordonnance...');
      setTimeout(() => {
        localStorage.setItem("current_patient_id", selectedPatient?.id || "");
        localStorage.setItem("current_patient_nom", formData.patient_nom);
        localStorage.setItem("docteur_id", String(docteurId));
        localStorage.setItem("current_motif", formData.motif);
        localStorage.setItem("current_note", formData.note);
        localStorage.setItem("current_allergies", formData.allergies);
        localStorage.setItem("current_consultation_id", consultationId);
        router.push(`/medecin/ordonnance?patient_id=${selectedPatient?.id}&patient_nom=${encodeURIComponent(formData.patient_nom)}&docteur_id=${docteurId}&consultation_id=${consultationId}`);
      }, 1500);
    } catch (err: unknown) {
      const e = err as { message?: string; detail?: string };
      showToast('error', e?.detail || e?.message || 'Erreur lors de la modification.');
    } finally {
      setSaving(false);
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

      {toast.type && (
        <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border ${toast.type === 'success'
            ? 'bg-green-50 border-green-200 text-green-800'
            : 'bg-red-50 border-red-200 text-red-800'
          }`}>
          {toast.type === 'success'
            ? <CheckCircle2 className="text-green-500 flex-shrink-0 w-5 h-5" />
            : <XCircle className="text-red-500 flex-shrink-0 w-5 h-5" />}
          <p className="text-sm font-medium">{toast.message}</p>
        </div>
      )}

      <main className="ml-60 flex-1 p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-navin-dark">Modifier la consultation</h1>
          <p className="text-slate-500 text-sm mt-1">Modifiez les informations de la consultation</p>
        </div>

        <form onSubmit={handleSubmit} className="card-navin max-w-2xl">
          <div className="space-y-5">

            {/* Patient selector */}
            <div>
              <label className="label-navin">Patient</label>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" value={patientSearch}
                  onChange={(e) => { setPatientSearch(e.target.value); setSelectedPatient(null); setShowDropdown(true); }}
                  onFocus={() => setShowDropdown(true)}
                  onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                  placeholder="Rechercher un patient..."
                  className="input-navin pl-9" />
                {showDropdown && filteredPatients.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                    {filteredPatients.map((p) => (
                      <button key={p.id} type="button" onMouseDown={() => handleSelectPatient(p)}
                        className="w-full text-left px-4 py-2.5 hover:bg-navin-light text-sm flex items-center gap-3">
                        <div className="w-7 h-7 rounded-full bg-navin-light flex items-center justify-center flex-shrink-0">
                          <User size={12} className="text-navin-primary" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-700">{p.prenom} {p.nom}</p>
                          <p className="text-xs text-slate-400">{p.age} ans</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Âge */}
            <div>
              <label className="label-navin">Âge du patient</label>
              <div className="relative">
                <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="number" name="patient_age" value={formData.patient_age}
                  onChange={handleChange} placeholder="Ex: 45" min={0} max={150}
                  className="input-navin pl-9" />
              </div>
            </div>

            {/* Date + Heure */}
            <div>
              <label className="label-navin">Date & Heure de la consultation</label>
              <CustomDatePicker value={date} onChange={setDate} showTime={true} disablePast={false} />
            </div>

            {/* Motif */}
            <div>
              <label className="label-navin">Motif</label>
              <div className="relative">
                <FileText size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" name="motif" value={formData.motif}
                  onChange={handleChange} placeholder="Ex: Douleurs thoraciques"
                  className="input-navin pl-9" />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="label-navin">Notes</label>
              <div className="relative">
                <FileText size={14} className="absolute left-3 top-4 text-slate-400" />
                <textarea name="note" value={formData.note} onChange={handleChange}
                  placeholder="Notes sur l'état du patient..." rows={5}
                  className="input-navin pl-9 resize-none" />
              </div>
            </div>

            {/* Allergies (optionnel) */}
            <div>
              <label className="label-navin">
                Allergies <span className="text-slate-400 font-normal text-xs">(optionnel)</span>
              </label>
              <div className="relative">
                <FileText size={14} className="absolute left-3 top-4 text-slate-400" />
                <textarea name="allergies" value={formData.allergies} onChange={handleChange}
                  placeholder="Ex: Pénicilline, aspirine, fruits de mer..." rows={3}
                  className="input-navin pl-9 resize-none" />
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-4 pt-2">
              <button type="submit" disabled={saving}
                className={`btn-navin flex items-center gap-2 ${saving ? 'opacity-50 cursor-not-allowed' : ''}`}>
                <Save size={16} />
                {saving ? 'Enregistrement...' : 'Sauvegarder les modifications'}
              </button>
              <button type="button" onClick={() => router.back()} disabled={saving}
                className="btn-navin-outline">
                Annuler
              </button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}