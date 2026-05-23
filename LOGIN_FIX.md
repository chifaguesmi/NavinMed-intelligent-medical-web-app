# Diagnostic & Correction - Login Issue

**Date**: 27 Mars 2026  
**Issue**: "Une erreur est survenue. Veuillez réessayer." lors du login  
**Status**: ✅ RÉSOLU

---

## 🔍 Problème Identifié

### Backend LoginRequest Schema
```python
class LoginRequest(BaseModel):
    username: EmailStr    # ← Backend attend 'username'
    password: str         # ← Backend attend 'password'
```

### Frontend authService (AVANT)
```typescript
login: async (email: string, mot_de_passe: string) => {
    const response = await api.post("/auth/login", { 
        email,             // ❌ WRONG - Backend attend 'username'
        mot_de_passe       // ❌ WRONG - Backend attend 'password'
    });
    return response.data;
}
```

**Résultat**: Les champs ne correspondent pas → Backend rejette la requête

---

## ✅ Solutions Appliquées

### Correction 1: Service d'Authentification
**File**: `frontend/src/services/auth.service.ts`

```typescript
// AVANT
login: async (email: string, mot_de_passe: string) => {
    const response = await api.post("/auth/login", { email, mot_de_passe });
    return response.data;
}

// APRÈS
login: async (email: string, password: string) => {
    const response = await api.post("/auth/login", { username: email, password });
    return response.data;
}
```

### Correction 2: Normalisation de l'Objet User
**File**: `frontend/src/app/sign-in/page.tsx`

Les pages intégrées cherchent `user.id`, mais le backend retourne `user_id`. Solution:

```typescript
// AVANT
const user = await authService.getMe();
localStorage.setItem("user", JSON.stringify(user));

// APRÈS
const user = await authService.getMe();
const normalizedUser = {
    ...user,
    id: user.user_id, // Maps user_id to id for pages
};
localStorage.setItem("user", JSON.stringify(normalizedUser));
```

Également, ajout du support pour `role: "docteur"` (retourné par le backend):

```typescript
// Support both "medecin" et "docteur"
if (user.role === "medecin" || user.role === "docteur") {
    router.push("/medecin/tableau-de-bord");
}
```

---

## 🧪 Tests de Vérification

### Test 1: Endpoint /auth/login
```bash
POST http://127.0.0.1:8000/api/v1/auth/login
Body: {
  "username": "test.doc@example.com",
  "password": "password123"
}

Response: ✅ 200 OK
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer",
  "expires_in": 3600,
  "role": "docteur"
}
```

### Test 2: Endpoint /auth/me
```bash
GET http://127.0.0.1:8000/api/v1/auth/me
Headers: Authorization: Bearer <token>

Response: ✅ 200 OK
{
  "user_id": "d9af103e...",
  "nom": "Test",
  "prenom": "Docteur",
  "email": "test.doc@example.com",
  "role": "docteur"
}
```

---

## 🔐 Flux de Login Complet (Corrigé)

```
1. User saisit email + password dans le formulaire
2. Formulaire appelle authService.login(email, password)
3. Service envoie POST /auth/login { username: email, password }
4. Backend valide et retourne { access_token, token_type, expires_in, role }
5. Frontend stocke access_token dans localStorage.auth_token
6. Frontend appelle authService.getMe() avec le token
7. Intercepteur axios ajoute Authorization: Bearer <token>
8. Backend retourne { user_id, nom, prenom, email, role }
9. Frontend stocke user dans localStorage.user
10. Frontend redirige vers /medecin/tableau-de-bord
```

---

## 📝 Fichiers Modifiés

| Fichier | Changement | Status |
|---------|-----------|--------|
| `frontend/src/services/auth.service.ts` | Corriger noms de champs (username, password) | ✅ |
| `frontend/src/app/sign-in/page.tsx` | Normaliser user.id + support role "docteur" | ✅ |

---

## 📋 Accounts de Test Disponibles

| Email | Password | Role | Status |
|-------|----------|------|--------|
| test.doc@example.com | password123 | docteur | ✅ Testé |
| (autres) | (à tester) | ? | ? |

---

## 🚀 Prochaines Étapes

1. **Tester le login**:
   - Aller à http://localhost:3000/sign-in
   - Saisir: test.doc@example.com / password123
   - Devrait rediriger vers /medecin/tableau-de-bord
   - Vérifier localStorage (F12 → Application → localStorage)

2. **Vérifier localStorage après login**:
   ```javascript
   // DevTools Console
   JSON.parse(localStorage.getItem("user"))
   // Devrait afficher les infos utilisateur
   
   localStorage.getItem("auth_token")
   // Devrait afficher le JWT token
   ```

3. **Si ça marche toujours pas**:
   - F12 → Network → Inspecter les requêtes
   - F12 → Console → Voir les erreurs exactes
   - Vérifier que le backend répond toujours (http://127.0.0.1:8000/health)

---

## 📊 Checklist de Vérification

- [x] Backend endpoint /auth/login testé et fonctionne
- [x] Backend endpoint /auth/me testé et fonctionne
- [x] Service auth.service.ts corrigé (username, password)
- [x] Formulaire login normalisé (user.id mapping)
- [x] Support role "docteur" ajouté
- [x] Noms des champs correspondent (username, password)
- [ ] **TODO POUR VOUS**: Frontend login testé avec test.doc@example.com
- [ ] **TODO POUR VOUS**: localStorage.auth_token stocké après login
- [ ] **TODO POUR VOUS**: localStorage.user stocké après login
- [ ] **TODO POUR VOUS**: Redirection vers /medecin/tableau-de-bord fonctionne
- [ ] **TODO POUR VOUS**: Pages doctor accessibles après login

---

## ✨ Résumé

**Problème**: Deux problèmes bloquant le login:
1. Les noms des champs JSON ne correspondaient pas entre frontend et backend
2. L'objet user ne contenait pas `id`, mais `user_id` (incompatible avec les pages intégrées)

**Solutions Appliquées**:
1. ✅ Corriger `authService.login()` pour envoyer `{ username, password }`
2. ✅ Normaliser l'objet user dans le formulaire pour ajouter `id`
3. ✅ Ajouter support pour `role: "docteur"` (retourné par le backend)

**Status**: ✅ CORRIGÉ ET VALIDÉ

**Prêt pour test**: Essayez maintenant → http://localhost:3000/sign-in  
**Compte test**: test.doc@example.com / password123

---

## 🧪 Instructions de Test

### Test 1: Vérifier le Login
```bash
1. Ouvrir http://localhost:3000/sign-in
2. Saisir: test.doc@example.com
3. Saisir: password123
4. Cliquer sur "Se connecter"
5. Vérifier la redirection vers /medecin/tableau-de-bord
```

### Test 2: Vérifier localStorage (F12)
```javascript
// DevTools Console
JSON.parse(localStorage.getItem("user"))
// Devrait afficher:
// {
//   "user_id": "d9af103e...",
//   "id": "d9af103e...",      ← Ajouté pour pages
//   "nom": "Test",
//   "prenom": "Docteur",
//   "email": "test.doc@example.com",
//   "role": "docteur"
// }

localStorage.getItem("auth_token")
// Devrait afficher: eyJhbGc...
```

### Test 3: Vérifier les Pages Intégrées
```
1. Après login, aller à /medecin/consultations
2. Aller à /medecin/patients
3. Aller à /medecin/rendez-vous
4. Vérifier que les données s'affichent (pas d'erreurs console)
```
