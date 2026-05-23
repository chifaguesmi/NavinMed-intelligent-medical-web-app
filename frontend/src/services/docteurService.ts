import api from "@/lib/api";

// ── Types profil (ton fichier) ────────────────────────────────────────────────

export interface DocteurProfil {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  addresse: string;
  specialite: string;
  rpps: string;
  ordre: string;
  hopital: string;
  experience: number;
  description?: string;
  mode_assistant: boolean;
  photo_url?: string | null;
  
}

export interface UpdateDocteurPayload {
  nom?: string;
  prenom?: string;
  email?: string;
  telephone?: string;
  addresse?: string;
}

// ── Types amie ────────────────────────────────────────────────────────────────

export interface PatientCreateInput {
  nom: string;
  prenom: string;
  email?: string;
  numero_telephone?: string;
  date_naissance?: string;
  adresse?: string;
  sexe?: string;
  groupe_sanguin?: string;
  antecedents?: string;
  docteur_id: string;
  statut?: string;  // ✅ ajoute cette ligne si manquante

}

export interface PatientUpdateInput {
  nom?: string;
  prenom?: string;
  email?: string;
  numero_telephone?: string;
  date_naissance?: string;
  adresse?: string;
  sexe?: string;
  groupe_sanguin?: string;
  antecedents?: string;
}

export interface ConsultationCreateInput {
  patient_id: string;
  docteur_id: string;
  patient_nom: string;
  patient_age: string;
  date_consultation: string;
  motif: string;
  note?: string | null;
}

export interface OrdonnanceCreateInput {
  patient_id: string;
  consultation_id?: string;
  medicament: string;
  dosage?: string;
  duree?: number;
}

export interface RendezVousCreateInput {
  patient_id: string;
  docteur_id: string;
  assistant_id?: string;
  patient_nom?: string;
  patient_telephone?: string;
  patient_email?: string;
  date_heure: string;
  motif?: string;
  statut?: string;
}

export interface DossierCreateInput {
  patient_id: string;
  consultation_id: string;
  titre: string;
  description: string;
  traitement?: string;
}

// ── Error helper ──────────────────────────────────────────────────────────────

function extractError(error: unknown): unknown {
  const e = error as { response?: { data?: unknown } };
  return e.response?.data ?? error;
}

// ── Service principal ─────────────────────────────────────────────────────────

const docteurService = {

  // ── Profil (ton code) ───────────────────────────────────────────────────────

  getProfil: async (docteur_id: string): Promise<DocteurProfil> => {
    const response = await api.get(`/docteurs/${docteur_id}`);
    return response.data;
  },

  updateProfil: async (docteur_id: string, payload: UpdateDocteurPayload) => {
    const response = await api.patch(`/docteurs/${docteur_id}`, payload);
    return response.data;
  },

  toggleModeAssistant: async (docteur_id: string, mode: boolean) => {
    const response = await api.patch(`/docteurs/${docteur_id}/mode-assistant`, { mode });
    return response.data;
  },

  uploadPhoto: async (docteur_id: string, file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post(`/docteurs/${docteur_id}/photo`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data.avatar_url;
  },

  // ── Docteurs (amie) ─────────────────────────────────────────────────────────

  getAllDocteurs: async () => {
    try {
      const response = await api.get("/docteurs");
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  getAssistantRequests: async (_docteurId: string) => {
    // The final workflow adds assistants directly; there is no pending request queue anymore.
    return [];
  },

  getAssistants: async (docteurId: string) => {
    try {
      const response = await api.get(`/docteurs/${docteurId}/assistants`);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  requestAssistant: async (_docteurId: string, _assistantId: string) => {
    throw new Error("Flux supprimé : le médecin ajoute directement l'assistant depuis la page assistants.");
  },

  acceptAssistant: async (_docteurId: string, assistantId: string) => {
    try {
      const response = await api.patch(`/assistants/${assistantId}/statut`, { statut: "ACTIF" });
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  rejectAssistant: async (_docteurId: string, assistantId: string) => {
    try {
      const response = await api.patch(`/assistants/${assistantId}/statut`, { statut: "SUSPENDU" });
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  // ── Patients (amie) ─────────────────────────────────────────────────────────

  createPatient: async (data: PatientCreateInput) => {
    try {
      const response = await api.post("/patients", data);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  getPatients: async (docteurId: string, skip = 0, limit = 10) => {
    try {
      const response = await api.get(`/patients/medecin/${docteurId}`, {
        params: { skip, limit },
      });
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  getPatient: async (patientId: string) => {
    try {
      const response = await api.get(`/patients/${patientId}`);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  updatePatient: async (patientId: string, data: PatientUpdateInput) => {
    try {
      const response = await api.put(`/patients/${patientId}`, data);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  deletePatient: async (patientId: string) => {
    try {
      await api.delete(`/patients/${patientId}`);
      return { success: true };
    } catch (error: unknown) { throw extractError(error); }
  },

  // ── Consultations (amie) ────────────────────────────────────────────────────

  getConsultations: async (docteurId: string, patientId?: string, skip = 0, limit = 10) => {
    try {
      const response = await api.get(`/medecins/${docteurId}/consultations`, {
        params: { patient_id: patientId, skip, limit },
      });
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  createConsultation: async (docteurId: string, data: ConsultationCreateInput) => {
    try {
      const response = await api.post(`/medecins/${docteurId}/consultations`, data);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  updateConsultationStatut: async (docteurId: string, consultationId: string, statut: string) => {
    try {
      const response = await api.patch(
        `/medecins/${docteurId}/consultations/${consultationId}/statut`,
        null,
        { params: { statut } }
      );
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  deleteConsultation: async (docteurId: string, consultationId: string) => {
    try {
      await api.delete(`/medecins/${docteurId}/consultations/${consultationId}`);
      return { success: true };
    } catch (error: unknown) { throw extractError(error); }
  },
  // update consultation
  updateConsultation: async (docteurId: string, consultationId: string, data: Partial<ConsultationCreateInput>) => {
    try {
      const response = await api.put(`/medecins/${docteurId}/consultations/${consultationId}`, data);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  downloadConsultationPDF: async (docteurId: string, consultationId: string) => {
    try {
      const response = await api.get(
        `/medecins/${docteurId}/consultations/${consultationId}/telecharger-pdf`,
        { responseType: "blob" }
      );
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  // ── Ordonnances (amie) ──────────────────────────────────────────────────────

  getOrdonnances: async (patientId: string) => {
    try {
      const response = await api.get(`/medecins/patients/${patientId}/ordonnances`);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  createOrdonnance: async (docteurId: string, data: OrdonnanceCreateInput) => {
    try {
      const response = await api.post(`/medecins/${docteurId}/ordonnances`, data);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  // ── Rendez-vous (amie) ──────────────────────────────────────────────────────

  getRendezVous: async (docteurId: string, dateDebut?: string, dateFin?: string, skip = 0, limit = 10) => {
    try {
      const response = await api.get(`/rendez-vous/docteur/${docteurId}`, {
        params: { date_debut: dateDebut, date_fin: dateFin, skip, limit },
      });
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  createRendezVous: async (data: RendezVousCreateInput) => {
    try {
      const response = await api.post("/rendez-vous/", data);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  updateRendezVousStatut: async (rdvId: string, statut: "EN_ATTENTE" | "CONFIRME" | "ANNULE") => {
    try {
      const response = await api.patch(`/rendez-vous/${rdvId}/statut`, null, {
        params: { statut },
      });
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  confirmRendezVous: async (rdvId: string) => {
    try {
      const response = await api.patch(`/rendez-vous/${rdvId}/statut`, null, {
        params: { statut: "CONFIRME" },
      });
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  cancelRendezVous: async (rdvId: string) => {
    try {
      const response = await api.patch(`/rendez-vous/${rdvId}/statut`, null, {
        params: { statut: "ANNULE" },
      });
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  // ── Dossiers (amie) ─────────────────────────────────────────────────────────

  getDossiers: async (docteurId: string, patientId?: string, skip = 0, limit = 10) => {
    try {
      const response = await api.get(`/medecins/${docteurId}/dossiers`, {
        params: { patient_id: patientId, skip, limit },
      });
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  createDossier: async (docteurId: string, data: DossierCreateInput) => {
    try {
      const response = await api.post(`/medecins/${docteurId}/dossiers`, data);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  updateDossier: async (docteurId: string, dossierId: string, data: DossierCreateInput) => {
    try {
      const response = await api.put(`/medecins/${docteurId}/dossiers/${dossierId}`, data);
      return response.data;
    } catch (error: unknown) { throw extractError(error); }
  },

  deleteDossier: async (docteurId: string, dossierId: string) => {
    try {
      await api.delete(`/medecins/${docteurId}/dossiers/${dossierId}`);
      return { success: true };
    } catch (error: unknown) { throw extractError(error); }
  },
};

export default docteurService;

// ── Shortcut services (amie) ──────────────────────────────────────────────────

export const consultationService = {
  get: (docteurId: string) => docteurService.getConsultations(docteurId),
  create: (docteurId: string, data: ConsultationCreateInput) =>
    docteurService.createConsultation(docteurId, data),
  delete: (docteurId: string, consultationId: string) =>
    docteurService.deleteConsultation(docteurId, consultationId),
  downloadPDF: (docteurId: string, consultationId: string) =>
    docteurService.downloadConsultationPDF(docteurId, consultationId),
};

export const ordonnanceService = {
  get: (patientId: string) => docteurService.getOrdonnances(patientId),
  create: (docteurId: string, data: OrdonnanceCreateInput) =>
    docteurService.createOrdonnance(docteurId, data),
};

export const dossierService = {
  get: (docteurId: string, patientId?: string) =>
    docteurService.getDossiers(docteurId, patientId),
  create: (docteurId: string, data: DossierCreateInput) =>
    docteurService.createDossier(docteurId, data),
  update: (docteurId: string, dossierId: string, data: DossierCreateInput) =>
    docteurService.updateDossier(docteurId, dossierId, data),
  delete: (docteurId: string, dossierId: string) =>
    docteurService.deleteDossier(docteurId, dossierId),
};

export const rendezVousService = {
  get: (docteurId: string) => docteurService.getRendezVous(docteurId),
  create: (data: RendezVousCreateInput) => docteurService.createRendezVous(data),
  confirm: (rdvId: string) => docteurService.confirmRendezVous(rdvId),
  cancel: (rdvId: string) => docteurService.cancelRendezVous(rdvId),
};