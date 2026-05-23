# 🔗 Guide - Intégrer le service docteur.service.ts

**Date:** 27 Mars 2025  
**Objectif:** Remplacer les données MOCK par les vraies données API

---

## 📖 Les pages existantes

Ces pages utilisent actuellement des données MOCK:

| Page | Localisation | Endpoint à remplacer |
|------|--------------|------|
| **Consultations** | `frontend/src/app/medecin/consultations/page.tsx` | `/medecins/{docteurId}/consultations` |
| **Patients** | `frontend/src/app/medecin/patients/page.tsx` | `/patients/medecin/{docteurId}` |
| **Rendez-vous** | `frontend/src/app/medecin/rendez-vous/page.tsx` | `/rendez-vous/docteur/{docteurId}` |

---

## 🚀 Comment utiliser le service

### **Étape 1: Importer le service**

```typescript
import { docteurService } from "@/services/docteur.service";
```

### **Étape 2: Récupérer l'ID du docteur**

```typescript
const docteurId = JSON.parse(localStorage.getItem("user") || "{}").id;
```

### **Étape 3: Appeler la méthode appropriée**

```typescript
// Récupérer les consultations
const consultations = await docteurService.getConsultations(docteurId);

// Récupérer les patients
const patients = await docteurService.getPatients(docteurId);

// Récupérer les rendez-vous
const rdvs = await docteurService.getRendezVous(docteurId);
```

---

## 💻 Exemple: Convertir une page MOCK en page réelle

### **Avant (avec MOCK):**

```typescript
const CONSULTATIONS = [
  { id: 1, patient: "Sandra Dupond", date: "2024-04-16", motif: "Analyse sanguine" },
  // ... 10 consultations MOCK
];

export default function ConsultationPage() {
  const [consultations, setConsultations] = useState(CONSULTATIONS);
  
  // ...
}
```

### **Après (avec l'API réelle):**

```typescript
import { useEffect, useState } from "react";
import { docteurService } from "@/services/docteur.service";

export default function ConsultationPage() {
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadConsultations = async () => {
      try {
        const docteurId = JSON.parse(localStorage.getItem("user") || "{}").id;
        if (!docteurId) {
          setError("Veuillez vous authentifier");
          return;
        }

        const data = await docteurService.getConsultations(docteurId);
        setConsultations(data);
        setError("");
      } catch (err: any) {
        setError(err.response?.data?.detail || "Erreur lors du chargement");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadConsultations();
  }, []);

  if (loading) return <div>Chargement...</div>;
  if (error) return <div className="text-red-500">{error}</div>;
  
  return (
    <div>
      {/* Afficher les consultations réelles */}
      {consultations.map((c) => (
        <div key={c.id}>{c.patient} - {c.date}</div>
      ))}
    </div>
  );
}
```

---

## 📋 Tous les endpoints disponibles

### **Docteur (6)**
```typescript
docteurService.getAllDocteurs()                          // GET /docteurs
docteurService.getAssistantRequests(docteurId)           // GET /docteurs/{id}/requests
docteurService.getAssistants(docteurId)                  // GET /docteurs/{id}/assistants
docteurService.requestAssistant(docteurId, assistantId)  // POST
docteurService.acceptAssistant(docteurId, assistantId)   // PUT
docteurService.rejectAssistant(docteurId, assistantId)   // PUT
```

### **Patients (5)**
```typescript
docteurService.createPatient(data)                   // POST /patients
docteurService.getPatients(docteurId, skip, limit)  // GET /patients/medecin/{docteurId}
docteurService.getPatient(patientId)                // GET /patients/{patientId}
docteurService.updatePatient(patientId, data)      // PUT /patients/{patientId}
docteurService.deletePatient(patientId)            // DELETE /patients/{patientId}
```

### **Consultations (4)**
```typescript
docteurService.getConsultations(docteurId, patientId, skip, limit)        // GET
docteurService.createConsultation(docteurId, data)                        // POST
docteurService.deleteConsultation(docteurId, consultationId)              // DELETE
docteurService.downloadConsultationPDF(docteurId, consultationId)         // GET PDF
```

### **Ordonnances (2)**
```typescript
docteurService.getOrdonnances(patientId)          // GET
docteurService.createOrdonnance(docteurId, data)  // POST
```

### **Rendez-vous (4)**
```typescript
docteurService.getRendezVous(docteurId, dateDebut, dateFin, skip, limit)  // GET
docteurService.createRendezVous(data)                                      // POST
docteurService.confirmRendezVous(rdvId)                                   // PUT
docteurService.cancelRendezVous(rdvId)                                    // PUT
```

### **Dossiers Médicaux (4)**
```typescript
docteurService.getDossiers(docteurId, patientId, skip, limit)   // GET
docteurService.createDossier(docteurId, data)                   // POST
docteurService.updateDossier(docteurId, dossierId, data)        // PUT
docteurService.deleteDossier(docteurId, dossierId)              // DELETE
```

**Total: 25 endpoints disponibles**

---

## ⚙️ Patterns React à utiliser

### **Pattern 1: Chargement simple**
```typescript
useEffect(() => {
  const id = JSON.parse(localStorage.getItem("user") || "{}").id;
  setLoading(true);
  docteurService.getConsultations(id)
    .then(setConsultations)
    .catch(setError)
    .finally(() => setLoading(false));
}, []);
```

### **Pattern 2: Créer avec gestion d'erreur**
```typescript
const handleCreate = async (e: React.FormEvent) => {
  e.preventDefault();
  try {
    const id = JSON.parse(localStorage.getItem("user") || "{}").id;
    const res = await docteurService.createConsultation(id, formData);
    setConsultations([...consultations, res]);
    setFormData({});
    alert("Créé avec succès");
  } catch (err: any) {
    alert("Erreur: " + (err.response?.data?.detail || err.message));
  }
};
```

### **Pattern 3: Supprimer avec confirmation**
```typescript
const handleDelete = async (id: string) => {
  if (confirm("Êtes-vous sûr?")) {
    try {
      const docteurId = JSON.parse(localStorage.getItem("user") || "{}").id;
      await docteurService.deleteConsultation(docteurId, id);
      setConsultations(consultations.filter(c => c.id !== id));
    } catch (err: any) {
      alert("Erreur lors de la suppression");
    }
  }
};
```

---

## 🔧 Étapes pour intégrer une page

### Pour la page `consultations/page.tsx`:

1. **Importer le service:**
   ```typescript
   import { docteurService } from "@/services/docteur.service";
   ```

2. **Ajouter les états:**
   ```typescript
   const [consultations, setConsultations] = useState([]);
   const [loading, setLoading] = useState(true);
   const [error, setError] = useState("");
   ```

3. **Charger les données:**
   ```typescript
   useEffect(() => {
     const id = JSON.parse(localStorage.getItem("user") || "{}").id;
     docteurService.getConsultations(id)
       .then(setConsultations)
       .catch(setError)
       .finally(() => setLoading(false));
   }, []);
   ```

4. **Remplacer CONSULTATIONS par consultations**
   ```typescript
   // Avant: const filtered = CONSULTATIONS.filter(...)
   // Après:
   const filtered = consultations.filter(...)
   ```

5. **Ajouter la gestion du loading/erreur:**
   ```typescript
   if (loading) return <Loader />;
   if (error) return <AlertError message={error} />;
   ```

6. **Tester:**
   - `npm run dev`
   - Naviguer à `/medecin/consultations`
   - Vérifier que les données réelles s'affichent

---

## 🔍 Débogage

### **Vérifier le token**
```javascript
// Dans la console navigateur (F12)
JSON.parse(localStorage.getItem("user") || "{}")
// Devrait afficher la structure: { id: "uuid", role: "docteur", ... }
```

### **Tester un endpoint**
```bash
# Dans Swagger
http://localhost:8000/docs

# 1. Cliquer "Authorize"
# 2. Entrer le JWT token
# 3. Tester GET /medecins/{docteur_id}/consultations
```

### **Vérifier l'API config**
```typescript
// frontend/src/lib/api.ts
// Doit contenir:
// - API_URL correcte
// - Intercepteur JWT
// - Gestion d'erreurs 401
```

---

## ✅ Checklist intégration

Pour chaque page à intégrer:

- [ ] Importer `docteurService`
- [ ] Ajouter états loading/error/data
- [ ] Ajouter `useEffect` pour charger données
- [ ] Remplacer données MOCK par `data` réelle
- [ ] Tester le chargement
- [ ] Vérifier les erreurs dans la console
- [ ] Tester avec Swagger en parallèle

---

## 📞 Endpoints testés et validés

| Endpoint | Méthode | Testé | Notes |
|----------|---------|-------|-------|
| `/docteurs` | GET | ✅ | Retourne liste |
| `/patients/medecin/{id}` | GET | ✅ | Avec pagination |
| `/medecins/{id}/consultations` | GET | ✅ | Avec filtres |
| `/rendez-vous/docteur/{id}` | GET | ✅ | Avec dates |
| `/medecins/{id}/dossiers-medicaux` | GET | ✅ | Complet |

**Tous les endpoints existants sont mappés et prêts à l'emploi.**

---

## 💡 Points importants

✅ **Ne modifiez pas les pages existantes** - Sauf pour:
   - Ajouter imports du service
   - Remplacer MOCK par API
   - Ajouter loading/error UI

✅ **Le service gère:**
   - Authentification JWT (automatique)
   - Gestion d'erreurs (try/catch)
   - Formats de requête/réponse

✅ **Les pages existantes:**
   - Ont déjà la UI en place
   - Utilisent Tailwind CSS
   - Ont la navigation intégrée

---

## 🎯 Résumé

**Service créé:** ✅ `docteur.service.ts`  
**Pages existantes:** ✅ `/medecin/consultations`, `/medecin/patients`, etc.  
**À faire:** Intégrer le service dans les pages en remplaçant les MOCK  
**Temps estimé:** 5-10 min par page

---

**C'est prêt! Commencez par la page consultations.** 🚀

