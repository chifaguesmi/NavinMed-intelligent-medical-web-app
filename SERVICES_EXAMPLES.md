# Exemples d'Utilisation des Services

## 🔐 Authentification

### Page de Login

```typescript
// src/app/auth/login/page.tsx
"use client";
import { authService } from "@/services/auth.service";
import { useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // Appel au service
      const response = await authService.login(email, password);
      
      // Sauvegarder le token
      localStorage.setItem("auth_token", response.access_token);
      localStorage.setItem("user", JSON.stringify(response));

      // Rediriger
      window.location.href = "/dashboard";
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erreur de connexion");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleLogin}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Mot de passe"
      />
      {error && <p className="text-red-500">{error}</p>}
      <button disabled={loading}>{loading ? "Connexion..." : "Se connecter"}</button>
    </form>
  );
}
```

---

## 📅 Rendez-vous

### Créer un Rendez-vous

```typescript
// src/app/appointments/new/page.tsx
"use client";
import { appointmentService } from "@/services/rendezVous.service";
import { useState } from "react";

export default function NewAppointmentPage() {
  const [formData, setFormData] = useState({
    patient_id: "",
    docteur_id: "",
    assistant_telephone: "",
    patient_nom: "",
    patient_telephone: "",
    patient_email: "",
    date_heure: "",
    motif: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const appointment = await appointmentService.create(formData);
      console.log("Rendez-vous créé:", appointment);
      
      // SMS sera envoyé automatiquement
      alert("Rendez-vous créé avec succès!");
    } catch (error: any) {
      alert(error.response?.data?.detail || "Erreur");
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="Nom du patient"
        value={formData.patient_nom}
        onChange={(e) => setFormData({...formData, patient_nom: e.target.value})}
      />
      <input
        type="email"
        placeholder="Email du patient"
        value={formData.patient_email}
        onChange={(e) => setFormData({...formData, patient_email: e.target.value})}
      />
      <input
        type="tel"
        placeholder="Téléphone du patient (+216...)"
        value={formData.patient_telephone}
        onChange={(e) => setFormData({...formData, patient_telephone: e.target.value})}
      />
      <input
        type="datetime-local"
        value={formData.date_heure}
        onChange={(e) => setFormData({...formData, date_heure: e.target.value})}
      />
      <textarea
        placeholder="Motif de la consultation"
        value={formData.motif}
        onChange={(e) => setFormData({...formData, motif: e.target.value})}
      ></textarea>
      <button type="submit">Créer Rendez-vous</button>
    </form>
  );
}
```

### Lister les Rendez-vous

```typescript
// src/app/appointments/page.tsx
"use client";
import { appointmentService } from "@/services/rendezVous.service";
import { useEffect, useState } from "react";

interface Appointment {
  id: string;
  patient_nom: string;
  date_heure: string;
  motif: string;
  statut: string;
}

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        const docteur_id = localStorage.getItem("docteur_id");
        if (docteur_id) {
          const data = await appointmentService.getByDoctor(docteur_id);
          setAppointments(data.items || []);
        }
      } catch (error) {
        console.error("Erreur lors du chargement des RDV:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAppointments();
  }, []);

  if (loading) return <p>Chargement...</p>;

  return (
    <div>
      <h1>Mes Rendez-vous</h1>
      {appointments.length === 0 ? (
        <p>Aucun rendez-vous</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Patient</th>
              <th>Date</th>
              <th>Motif</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {appointments.map((apt) => (
              <tr key={apt.id}>
                <td>{apt.patient_nom}</td>
                <td>{new Date(apt.date_heure).toLocaleString()}</td>
                <td>{apt.motif}</td>
                <td>{apt.statut}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
```

---

## 👥 Patients

### Lister les Patients

```typescript
// src/app/patients/page.tsx
"use client";
import { patientService } from "@/services/patient.service";
import { useEffect, useState } from "react";

interface Patient {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  numero_telephone: string;
  date_naissance: string;
}

export default function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPatients = async () => {
      try {
        const data = await patientService.getAll();
        setPatients(data.items || []);
      } catch (error) {
        console.error("Erreur:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPatients();
  }, []);

  return (
    <div>
      <h1>Liste des Patients</h1>
      {loading ? (
        <p>Chargement...</p>
      ) : (
        <div className="grid gap-4">
          {patients.map((patient) => (
            <div key={patient.id} className="border p-4 rounded">
              <h3>{patient.prenom} {patient.nom}</h3>
              <p>Email: {patient.email}</p>
              <p>Téléphone: {patient.numero_telephone}</p>
              <p>Né le: {patient.date_naissance}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

---

## 📱 Notifications SMS

### Envoyer un SMS

```typescript
// Envoyer une notification SMS
import { notificationService } from "@/services/notification.service";

const sendNotification = async () => {
  try {
    const sms = await notificationService.sendSMS(
      "docteur-uuid",
      "patient-uuid",
      "Rappel: Votre RDV demain à 10:00"
    );
    console.log("SMS envoyé:", sms);
  } catch (error) {
    console.error("Erreur SMS:", error);
  }
};
```

### Historique SMS

```typescript
const fetchSMSHistory = async () => {
  try {
    const history = await notificationService.getSMSHistory("docteur-uuid");
    console.log("Historique SMS:", history.sms);
  } catch (error) {
    console.error("Erreur:", error);
  }
};
```

---

## 🎨 Hook Personnalisé pour l'Authentification

### Créer un Hook

```typescript
// src/hooks/useAuth.ts
import { useEffect, useState } from "react";
import { authService } from "@/services/auth.service";

export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const currentUser = authService.getCurrentUser();
    setUser(currentUser);
    setLoading(false);
  }, []);

  return {
    user,
    loading,
    isAuthenticated: !!user,
  };
}
```

### Utiliser le Hook

```typescript
"use client";
import { useAuth } from "@/hooks/useAuth";

export default function Dashboard() {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) return <p>Chargement...</p>;
  if (!isAuthenticated) return <p>Non connecté</p>;

  return <h1>Bienvenue, {user?.email}!</h1>;
}
```

---

## ⚠️ Gestion des Erreurs

```typescript
try {
  const result = await apiService.someMethod();
} catch (error: any) {
  // Erreur réseau
  if (!error.response) {
    console.error("Erreur réseau ou serveur indisponible");
  }
  // Erreur 401 (non authentifié)
  else if (error.response?.status === 401) {
    console.error("Token expiré, redirection vers login");
    window.location.href = "/sign-in";
  }
  // Autre erreur serveur
  else if (error.response?.status === 500) {
    console.error("Erreur serveur:", error.response.data);
  }
  // Erreur de validation
  else if (error.response?.status === 422) {
    console.error("Données invalides:", error.response.data.detail);
  }
}
```

---

✨ **Tous vos services sont maintenant connectés!**
