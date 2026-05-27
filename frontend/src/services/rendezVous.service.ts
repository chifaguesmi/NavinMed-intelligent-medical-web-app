import api from "@/lib/api";

interface CreateRendezVousPayload {
  patient_id?: string;
  docteur_id: string;
  assistant_id?: string;
  date_heure: string;
  motif: string;
  statut?: string;
  patient_nom?: string;
  patient_telephone?: string;
  patient_email?: string;
}

export const rendezVousService = {
  getByDoctor: async (docteur_id: string) => {
    const response = await api.get(`/rendez-vous/docteur/${docteur_id}`);
    return response.data;
  },
  getByPatient: async (patient_id: string) => {
    const response = await api.get(`/rendez-vous/patient/${patient_id}`);
    return response.data;
  },

  create: async (data: CreateRendezVousPayload) => {
    const response = await api.post("/rendez-vous/", data);
    return response.data;
  },

  updateStatut: async (rdv_id: string, statut: string, motif?: string) => {
    const params = new URLSearchParams({ statut });
    if (motif) params.append("motif", motif);
    const response = await api.patch(`/rendez-vous/${rdv_id}/statut?${params.toString()}`);
    return response.data;
  },

  delete: async (rdv_id: string) => {
    const response = await api.delete(`/rendez-vous/${rdv_id}`);
    return response.data;
  },
};







