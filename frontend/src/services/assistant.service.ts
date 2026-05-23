import api from "@/lib/api";

export const assistantService = {
    getProfil: async (assistantId: string) => {
        const response = await api.get(`/assistants/${assistantId}/profil`);
        return response.data;
    },

    updateProfil: async (assistantId: string, data: any) => {
        const response = await api.put(`/assistants/${assistantId}/profil`, data);
        return response.data;
    },
};