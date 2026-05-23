import api from "@/lib/api";

export interface Document {
  id: string;
  nom: string;
  type: string;
  contenu: string;
  date_ajout?: string;
  patient_id: string;
  fichier_url?: string;  // ✅
}

const documentService = {
  uploadDocument: async (
    patientId: string,
    nom: string,
    typeDocument: string,
    fichier: File,
    consultationId?: string
  ): Promise<Document> => {
    const formData = new FormData();
    formData.append("patient_id", patientId);
    formData.append("nom", nom);
    formData.append("type_document", typeDocument);
    formData.append("fichier", fichier);
    if (consultationId) formData.append("consultation_id", consultationId);

    try {
      const response = await api.post("/documents/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return response.data;
    } catch (error: unknown) {
      const axiosErr = error as { response?: { data?: unknown } };
      console.error("422 detail:", JSON.stringify(axiosErr.response?.data));
      throw error;
    }
  },

  getDocumentsPatient: async (patientId: string): Promise<Document[]> => {
    try {
      const response = await api.get(`/documents/patient/${patientId}`);
      return Array.isArray(response.data) ? response.data : [];
    } catch (error) {
      console.error("Erreur récupération documents:", error);
      return [];
    }
  },

  deleteDocument: async (documentId: string): Promise<void> => {
    await api.delete(`/documents/${documentId}`);
  },

  getDocument: async (documentId: string): Promise<Document> => {
    const response = await api.get(`/documents/${documentId}`);
    return response.data;
  },
};

export default documentService;