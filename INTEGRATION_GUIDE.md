# Guide d'Intégration Backend & Frontend

## 📋 Architecture

```
Frontend (Next.js)          Backend (FastAPI)
   :3000                        :8000
    |                             |
    |--- HTTP/REST/JSON ---------|
    |                             |
    |--- JWT Tokens via Header --|
    |                             |
```

---

## 🚀 Démarrer l'Application

### **Étape 1: Démarrer le Backend**

```bash
cd backend
# Activer le virtualenv
.\venv\Scripts\Activate.ps1

# Lancer le serveur
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

✅ Backend: `http://localhost:8000`
📚 API Docs: `http://localhost:8000/docs`

### **Étape 2: Démarrer le Frontend**

```bash
cd frontend

# Installation des dépendances (première fois)
npm install

# Lancer le serveur de développement
npm run dev
```

✅ Frontend: `http://localhost:3000`

### **Étape 3: Tester la Connexion**

1. Ouvrir `http://localhost:3000` dans le navigateur
2. Aller à la page de connexion
3. Vérifier la console (F12) pour les requêtes API
4. Vérifier que les requêtes vont vers `http://localhost:8000/api/v1`

---

## 🔗 Configuration de l'API

### **Frontend - Configuration Existante**

**Fichier:** `frontend/src/lib/api.ts`

```typescript
import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
});

// Ajouter le JWT token automatiquement
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("auth_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Redirection si token expiré
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("auth_token");
      window.location.href = "/sign-in";
    }
    return Promise.reject(error);
  }
);

export default api;
```

### **Backend - CORS Configuration**

**Fichier:** `backend/app/main.py`

```python
from fastapi.middleware.cors import CORSMiddleware

# Ajouter après la création de l'app:
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # Frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## 📡 Services Disponibles

### **1. Authentification** (`src/services/auth.service.ts`)

```typescript
import { authService } from "@/services/auth.service";

// Login
const user = await authService.login("email@example.com", "password");

// Register
const newUser = await authService.register({/* données */});

// Get Current User
const profile = await authService.getMe();

// Logout
authService.logout();
```

### **2. Rendez-vous** (`src/services/rendezVous.service.ts`)

```typescript
import { appointmentService } from "@/services/rendezVous.service";

// Créer RDV
const rdv = await appointmentService.create({
  patient_id: "...",
  docteur_id: "...",
  assistant_telephone: "+216...",
  date_heure: new Date(),
  motif: "Consultation"
});

// Lister RDV du docteur
const rdvs = await appointmentService.getByDoctor(docteur_id);

// Confirmer RDV
await appointmentService.updateStatus(rdv_id, "CONFIRME");
```

### **3. Patients** (`src/services/patient.service.ts`)

```typescript
import { patientService } from "@/services/patient.service";

// Lister patients
const patients = await patientService.getAll();

// Créer patient
const patient = await patientService.create({/* données */});

// Modifier patient
await patientService.update(patient_id, {/* données */});
```

### **4. Notifications** (`src/services/notification.service.ts`)

```typescript
import { notificationService } from "@/services/notification.service";

// Envoyer SMS
const sms = await notificationService.sendSMS(
  docteur_id,
  patient_id,
  "Message text"
);

// Historique SMS
const history = await notificationService.getSMSHistory(docteur_id);
```

---

## 🌍 Variables d'Environnement

### **Frontend** (`frontend/.env.local`)

```bash
# Développement
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1

# Production
# NEXT_PUBLIC_API_URL=https://api.navinmed.tn/api/v1
```

### **Backend** (`backend/.env`)

```bash
# Database
DATABASE_URL=postgresql://user:password@localhost/navinmed

# SMS Service
WINSMS_API_TOKEN=your_token_here
WINSMS_SENDER_ID=NavinMed

# JWT & Security
JWT_SECRET_KEY=your_secret_key_change_this
JWT_ALGORITHM=HS256

# Debug
DEBUG=True
```

---

## 📊 Structure des Requêtes

### **Login:**
```
POST /api/v1/auth/login
{
  "email": "user@example.com",
  "mot_de_passe": "password123"
}

Response:
{
  "access_token": "eyJ0eXAi...",
  "token_type": "bearer",
  "role": "docteur",
  "expires_in": 3600
}
```

### **Créer Rendez-vous:**
```
POST /api/v1/rendez-vous/
{
  "patient_id": "uuid",
  "docteur_id": "uuid",
  "assistant_telephone": "+21612345678",
  "patient_nom": "John Doe",
  "patient_telephone": "+21612345678",
  "patient_email": "john@example.com",
  "date_heure": "2026-03-27T10:00:00",
  "motif": "Consultation générale"
}
```

---

## 🧪 Tester la Connexion

### **Depuis le Frontend (Console):**

```javascript
// Tester l'API
const response = await fetch('http://localhost:8000/health/sms');
const data = await response.json();
console.log(data);

// Avec token JWT
const token = localStorage.getItem('auth_token');
const response2 = await fetch('http://localhost:8000/api/v1/auth/me', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});
```

### **Avec cURL (Backend Health):**

```bash
curl http://localhost:8000/health/sms
curl http://localhost:8000/docs  # Swagger UI
```

---

## ⚠️ Problèmes Courants et Solutions

| Problème | Solution |
|----------|----------|
| "CORS error" | Vérifier que le backend a CORS configuré pour `http://localhost:3000` |
| "401 Unauthorized" | Token JWT expiré ou non valide - se reconnecter |
| "Network error" | Backend pas en cours d'exécution - vérifier `http://localhost:8000` |
| "API not found (404)" | Vérifier l'URL: `/api/v1/**` pas juste `/api/**` |
| "Cannot POST to..." | Vérifier que `NEXT_PUBLIC_API_URL` est correct |

---

## 🚢 Déploiement en Production

### **Frontend (Vercel):**
```bash
npm run build
npm run start

# Variables d'environnement sur Vercel:
NEXT_PUBLIC_API_URL=https://api.navinmed.tn/api/v1
```

### **Backend (Heroku/Cloud):**
```bash
# Lancer avec workers
gunicorn app.main:app --workers 4

# Variables d'environnement:
DATABASE_URL=postgresql://...
WINSMS_API_TOKEN=...
```

---

## 📚 Ressources Utiles

- 📖 [Next.js Documentation](https://nextjs.org/docs)
- 📖 [FastAPI Documentation](https://fastapi.tiangolo.com)
- 📖 [Axios Documentation](https://axios-http.com)
- 🔐 [JWT Authentication](https://jwt.io)
- 🌐 [CORS Explained](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS)

---

## ✅ Checklist de Vérification

- [ ] Backend démarré sur `http://localhost:8000`
- [ ] Frontend démarré sur `http://localhost:3000`
- [ ] CORS configuré sur le backend
- [ ] `.env` de variables d'environnement configuré
- [ ] Tests de connexion réussis
- [ ] Requêtes API visibles dans la console du navigateur
- [ ] JWT token sauvegardé dans `localStorage`

✨ **Vous êtes prêt à développer!**
