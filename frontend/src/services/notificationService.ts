import api from "@/lib/api";

export interface Notification {
  id: string;
  type: string;
  message: string;
  lu: boolean;
  date_envoi: string;
  assistant_id?: string;
}

const notificationService = {
  getAll: async (userId: string) => {
    const response = await api.get(`/notifications/${userId}/notifications`);
    return response.data;
  },

  markAsRead: async (userId: string, notifId: string) => {
    await api.put(`/notifications/${userId}/notifications/${notifId}/lu`);
  },

  markAllAsRead: async (userId: string) => {
    await api.put(`/notifications/${userId}/notifications/tout-lire`);
  },

  delete: async (userId: string, notifId: string) => {
    await api.delete(`/notifications/${userId}/notifications/${notifId}`);
  },

  acceptAssistant: async (assistantId: string, _docteurId: string) => {
    await api.patch(`/assistants/${assistantId}/statut`, { statut: "ACTIF" });
  },

  refuseAssistant: async (assistantId: string) => {
    await api.patch(`/assistants/${assistantId}/statut`, { statut: "SUSPENDU" });
  },
};

export default notificationService;