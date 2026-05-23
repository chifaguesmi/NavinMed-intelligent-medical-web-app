import api from "@/lib/api";

export interface Contact {
  id: string;
  nom: string;
  prenom: string;
  role: string;
  specialite?: string;
  online?: boolean;
  avatar_url?: string | null;
}

export interface ChatMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  timestamp: string;
  seen: boolean;
  edited: boolean;
  fichier_url?: string | null;
  fichier_nom?: string | null;
}

const messageService = {

  getContacts: async (userId: string): Promise<Contact[]> => {
    const response = await api.get(`/messages/contacts/${userId}`);
    const data = response.data;
    const list = Array.isArray(data) ? data : (data?.contacts ?? data?.items ?? []);
    return list.map((c: any) => ({
      id: c.user_id ?? c.id,
      nom: c.nom ?? "",
      prenom: c.prenom ?? "",
      role: c.role ?? "",
      specialite: c.specialite,
      online: c.online ?? false,
      avatar_url: c.avatar_url ?? null,
    }));
  },

  getHistorique: async (userId: string, contactId: string): Promise<ChatMessage[]> => {
    const response = await api.get(`/messages/historique/${userId}/${contactId}`);
    const data = response.data;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.messages)) return data.messages;
    return [];
  },

  getRecentConversations: async (userId: string): Promise<{ contact: Contact; lastMessage: ChatMessage }[]> => {
    const response = await api.get(`/messages/conversations/${userId}`);
    const data = response.data;
    const list = Array.isArray(data) ? data : (data?.conversations ?? data?.items ?? []);

    return list
  .filter((item: any) => item?.contact?.id || item?.user_id)
  .map((item: any) => {
    const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
    const toAbsolute = (url?: string) => {
      if (!url) return "";
      if (url.startsWith("http")) return url;
      return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
    };

    if (item?.contact?.id) {
      return {
        contact: {
          id: item.contact.id,
          nom: item.contact.nom ?? "",
          prenom: item.contact.prenom ?? "",
          role: item.contact.role ?? "",
          specialite: item.contact.specialite,
          online: item.contact.online ?? false,
          avatar_url: toAbsolute(item.contact.avatar_url || item.contact.photo_url || item.contact.photoUrl), // ✅
        },
        lastMessage: item.lastMessage ?? item.last_message,
      };
    }
    return {
      contact: {
        id: item.user_id,
        nom: item.nom ?? "",
        prenom: item.prenom ?? "",
        role: item.role ?? "",
        specialite: item.specialite,
        online: item.online ?? false,
        avatar_url: toAbsolute(item.avatar_url || item.photo_url || item.photoUrl), // ✅
      },
      lastMessage: {
        id: item.last_message_id ?? "",
        sender_id: item.sender_id ?? "",
        recipient_id: userId,
        content: item.preview ?? item.content ?? "",
        timestamp: item.time ?? item.timestamp ?? new Date().toISOString(),
        seen: item.unread === false || item.seen === true,
        edited: false,
        fichier_url: null,
        fichier_nom: null,
      },
    };
  });
  },

  markAsSeen: async (userId: string, contactId: string): Promise<void> => {
    await api.patch(`/messages/seen/${userId}/${contactId}`);
  },

  checkOnline: async (userId: string): Promise<boolean> => {
    try {
      const response = await api.get(`/messages/online/${userId}`);
      return response.data?.online ?? false;
    } catch {
      return false;
    }
  },

  envoyerFichier: async (
    senderId: string,
    recipientId: string,
    file: File
  ): Promise<ChatMessage> => {
    const formData = new FormData();
    formData.append("fichier", file);
    const response = await api.post(
      `/messages/envoyer-fichier?sender_id=${senderId}&recipient_id=${recipientId}`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return response.data;
  },

  // Backend: PUT /messages/edit/{message_id}?content=...&user_id=...
  editMessage: async (
    messageId: string,
    content: string,
    userId: string
  ): Promise<ChatMessage> => {
    const response = await api.put(
      `/messages/edit/${messageId}`,
      null,
      {
        params: {
          content,
          user_id: userId,
        },
      }
    );
    return response.data;
  },

  // Backend: DELETE /messages/delete/{message_id}?user_id=...
  deleteMessage: async (messageId: string, userId: string): Promise<void> => {
    await api.delete(`/messages/delete/${messageId}`, {
      params: { user_id: userId },
    });
  },
};

export default messageService;