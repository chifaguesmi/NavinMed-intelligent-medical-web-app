import api from "@/lib/api";

interface RegisterData {
  email: string;
  password: string;
  [key: string]: string;
}

// ─── Cookie helpers ───────────────────────────────────────────────────────────
function setCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; SameSite=Lax`;
}

function clearCookie(name: string) {
  document.cookie = `${name}=; path=/; max-age=0`;
}

export const authService = {
  login: async (email: string, password: string) => {
    const response = await api.post("/auth/login", {
      username: email,
      password: password,
    });

    const data = response.data;

    // Save to localStorage
    if (data.access_token) {
      localStorage.setItem("auth_token", data.access_token);
    }
    if (data.user) {
      localStorage.setItem("user", JSON.stringify(data.user));
    }

    // Sync to cookies for middleware
    if (data.access_token) {
      setCookie("auth_token", data.access_token);
    }
    const role = data.role || data.user?.role;
    if (role) {
      setCookie("user_role", String(role).toUpperCase());
    }

    return data;
  },

  register: async (data: RegisterData) => {
    const response = await api.post("/auth/register", data);
    return response.data;
  },

  getMe: async () => {
    const response = await api.get("/auth/me");
    const user = response.data;
    if (user?.role) {
      setCookie("user_role", String(user.role).toUpperCase());
    }
    return user;
  },

  updateProfile: async (data: {
    nom?: string; prenom?: string; email?: string;
    specialite?: string; hopital?: string; addresse?: string;
    telephone?: string; description?: string; experience?: number;
  }) => {
    const response = await api.put("/auth/me", data);
    return response.data;
  },

  changePassword: async (data: {
    ancien_mot_de_passe: string;
    nouveau_mot_de_passe: string;
    confirmation: string;
  }) => {
    const response = await api.post("/auth/change-password", data);
    return response.data;
  },

  forgotPassword: async (email: string) => {
    const response = await api.post("/auth/forgot-password", { email });
    return response.data;
  },

  resetPassword: async (token: string, nouveau_mot_de_passe: string) => {
    const response = await api.post("/auth/reset-password", { token, nouveau_mot_de_passe });
    return response.data;
  },

  logout: async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.warn("Route backend /auth/logout absente ou erreur logout :", error);
    } finally {
      // Clear localStorage
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user");
      // Clear cookies so middleware stops protecting routes
      clearCookie("auth_token");
      clearCookie("user_role");
    }
  },

  getCurrentUser: () => {
    if (typeof window === "undefined") return null;
    const user = localStorage.getItem("user");
    return user ? JSON.parse(user) : null;
  },
};