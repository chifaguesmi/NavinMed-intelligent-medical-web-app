# 🧪 COMPLETE INTEGRATION TEST PLAN
# Date: 28 March 2026
# Duration: ~15 minutes
# Prerequisites: Backend ✅ Running + Frontend ✅ Running

## ============================================
## STEP 1: LOGIN TEST (2 mins)
## ============================================

### Instructions:
1. Open browser: http://localhost:3000/sign-in
2. Email: test.doc@example.com
3. Password: password123
4. Click "Se connecter"

### Expected Results:
✅ No errors in console
✅ Redirects to /medecin/tableau-de-bord (automatic)
✅ Page loads with stats visible
✅ localStorage has:
   - auth_token: <JWT token>
   - user: {id: "...", user_id: "...", nom: "Test", role: "docteur"}

### Verification:
- Press F12 → Console → No errors
- Run in console: localStorage.getItem('auth_token') → Should show token
- Run in console: JSON.parse(localStorage.getItem('user')).id → Should show UUID

---

## ============================================
## STEP 2: DASHBOARD TEST (1 min)
## ============================================

### Location: http://localhost:3000/medecin/tableau-de-bord

### Verify Elements:
✅ Stats visible (Patients total, Consultations ce mois, RDV aujourd'hui)
✅ "RDV d'aujourd'hui" section loads
✅ "Consultations récentes" section loads
✅ "Voir tout" links are clickable

### If Data Not Loading:
- F12 → Console → Check for errors
- F12 → Network → Check /api/v1/patients, /consultations, /rendez-vous calls
- Should see 200 status or data from MOCK fallback

---

## ============================================
## STEP 3: CREATE PATIENT TEST (3 mins)
## ============================================

### Location: http://localhost:3000/medecin/patients/ajouter

### Form Fields to Fill:
✅ Nom: "TestPatient123"
✅ Prénom: "Creation"
✅ Genre: "Homme"
✅ Date de naissance: Any date (e.g., 1990-05-15)
✅ Téléphone: "+33612345678"
✅ Email: "testpat123@example.com"
✅ Adresse: "123 Rue Test, Paris"
✅ Groupe sanguin: "O+"
✅ Antécédents: "Aucun" (optional, leave empty is OK)
✅ Documents: (optional, skip)

### Expected Behavior:
1. Click "Enregistrer le patient"
2. Button shows "Enregistrement..." (loading state)
3. Green toast appears: "Patient ajouté avec succès !"
4. ✅ Auto-redirects to /medecin/patients (after 1.5 seconds)

### If FAILS:
- F12 → Console → Look for:
  - "📤 Patient data to send: {..."
  - "❌ Error Details:"
  - Copy the error message completely
  - This error will help diagnose the problem

---

## ============================================
## STEP 4: VERIFY NEW PATIENT IN LIST (2 mins)
## ============================================

### Location: http://localhost:3000/medecin/patients

### Expected:
✅ Page loads with patient list
✅ "TestPatient123 Creation" appears in the list
✅ Can see patient details:
   - Age
   - Phone
   - Email
   - Last visit (or creation date)

### If Not Visible:
- Refresh page (F5)
- Check console for errors
- Check Network tab for API calls

---

## ============================================
## STEP 5: DASHBOARD REFRESH TEST (1 min)
## ============================================

### Go Back To Dashboard:
- http://localhost:3000/medecin/tableau-de-bord
- (Or click from sidebar)

### Verify Stats Updated:
✅ "Patients total" increased by 1
✅ New patient might appear in lists (if in same timeframe)

### Expected:
Stats should reflect the newly created patient

---

## ============================================
## STEP 6: FULL NAVIGATION TEST (3 mins)
## ============================================

### From Dashboard, Click "Voir tout" for Each Section:

#### Test 1: Patients (Voir tout)
1. Click: "Voir tout" next to "Patients total" or go to /medecin/patients
2. Expected: Full patients list loads
3. New patient "TestPatient123 Creation" is visible

#### Test 2: Consultations (Voir tout)
1. Click: "Voir tout" for consultations (or /medecin/consultations)
2. Expected: Full consultations list loads with data or MOCK

#### Test 3: RDV (Voir tout)
1. Click: "Voir tout" for RDV (or /medecin/rendez-vous)
2. Expected: Full RDV list loads with data or MOCK

### Result:
✅ All navigation works
✅ No 404 errors
✅ Data displays correctly

---

## ============================================
## STEP 7: LOGOUT TEST (1 min)
## ============================================

### Find Logout:
- Look for menu/profile icon (top right or sidebar)
- Click "Déconnexion" or "Logout"

### Expected:
✅ localStorage cleared
✅ Redirects to /sign-in
✅ Cannot access /medecin/tableau-de-bord (should redirect to /sign-in)

### Verify:
- F12 → Console: localStorage.getItem('auth_token') → Returns null
- localStorage.getItem('user') → Returns null

---

## ============================================
## STEP 8: RE-LOGIN TEST (1 min)
## ============================================

### After Logout, Re-login:
1. Email: test.doc@example.com
2. Password: password123
3. Click "Se connecter"

### Expected:
✅ Logs in successfully
✅ Redirects to dashboard
✅ Dashboard loads and data is restored
✅ Newly created patient still visible in list

---

## ============================================
## RESULTS SUMMARY
## ============================================

### If ALL Tests Pass ✅:
- Backend integration is working
- Patient creation is working
- Data persistence is working
- Navigation is working
- Authentication is working

### If ANY Test Fails ❌:
- Open F12 → Console
- Copy all error messages
- Take screenshot of error
- Share with debugging info

---

## ============================================
## DEBUGGING CHECKLIST (IF ISSUES)
## ============================================

✅ Both backend and frontend are running
✅ Backend URL: http://127.0.0.1:8000 (check /health)
✅ Frontend URL: http://localhost:3000
✅ No network errors in F12 → Network tab
✅ No CORS errors in F12 → Console
✅ Token is valid (not expired)
✅ Database connection working

---

## NEXT STEPS AFTER ALL TESTS PASS:

1. Edit Patient functionality
2. Create Consultation
3. Update RDV
4. Delete options
5. Bulk operations
6. Reporting features

---

**Start with STEP 1 → Login Test**

Go to: http://localhost:3000/sign-in
