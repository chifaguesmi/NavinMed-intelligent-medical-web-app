import api from "@/lib/api";

interface PatientData {
  [key: string]: unknown;
}

export const patientService = {
  getPatientsByDoctor: async (docteur_id: string) => {
    const response = await api.get(`/patients/medecin/${docteur_id}`);
    return response.data;
  },

  getPatient: async (patient_id: string) => {
    const response = await api.get(`/patients/${patient_id}`);
    return response.data;
  },

  createPatient: async (data: PatientData) => {
    const response = await api.post("/patients", data);
    return response.data;
  },

  updatePatient: async (patient_id: string, data: PatientData) => {
    const response = await api.put(`/patients/${patient_id}`, data);
    return response.data;
  },

  deletePatient: async (patient_id: string) => {
    const response = await api.delete(`/patients/${patient_id}`);
    return response.data;
  },
};