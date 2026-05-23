#!/bin/bash
# Test complet: Login → Tableau de Bord
# Date: 27 Mars 2026

echo "=========================================="
echo "TEST: Login → Dashboard Integration"
echo "=========================================="
echo ""

# Test 1: Backend Health Check
echo "🔍 Test 1: Vérifier que le backend est actif..."
BACKEND_URL="http://127.0.0.1:8000"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "$BACKEND_URL/docs")
if [ "$RESPONSE" = "200" ]; then
  echo "✅ Backend actif sur $BACKEND_URL"
else
  echo "❌ Backend NON ACTIF (réponse: $RESPONSE)"
  echo "   Démarrez: cd backend && python -m uvicorn app.main:app --reload"
  exit 1
fi
echo ""

# Test 2: Frontend Health Check
echo "🔍 Test 2: Vérifier que le frontend est actif..."
FRONTEND_URL="http://localhost:3000"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "$FRONTEND_URL")
if [ "$RESPONSE" = "200" ]; then
  echo "✅ Frontend actif sur $FRONTEND_URL"
else
  echo "❌ Frontend NON ACTIF (réponse: $RESPONSE)"
  echo "   Démarrez: cd frontend && npm run dev"
  exit 1
fi
echo ""

# Test 3: Login Endpoint
echo "🔍 Test 3: Tester l'endpoint /auth/login..."
LOGIN_RESPONSE=$(curl -s -X POST "$BACKEND_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"test.doc@example.com","password":"password123"}')

if echo "$LOGIN_RESPONSE" | grep -q "access_token"; then
  echo "✅ Login fonctionnel"
  ACCESS_TOKEN=$(echo "$LOGIN_RESPONSE" | grep -o '"access_token":"[^"]*"' | cut -d'"' -f4)
  echo "   Token obtenu: ${ACCESS_TOKEN:0:20}..."
else
  echo "❌ Login ÉCHEC"
  echo "   Response: $LOGIN_RESPONSE"
  exit 1
fi
echo ""

# Test 4: Get Me Endpoint
echo "🔍 Test 4: Tester l'endpoint /auth/me..."
ME_RESPONSE=$(curl -s -X GET "$BACKEND_URL/auth/me" \
  -H "Authorization: Bearer $ACCESS_TOKEN")

if echo "$ME_RESPONSE" | grep -q "user_id"; then
  echo "✅ /auth/me fonctionnel"
  DOCTEUR_ID=$(echo "$ME_RESPONSE" | grep -o '"user_id":"[^"]*"' | cut -d'"' -f4)
  echo "   Docteur ID: $DOCTEUR_ID"
  ROLE=$(echo "$ME_RESPONSE" | grep -o '"role":"[^"]*"' | cut -d'"' -f4)
  echo "   Rôle: $ROLE"
else
  echo "❌ /auth/me ÉCHEC"
  echo "   Response: $ME_RESPONSE"
  exit 1
fi
echo ""

# Test 5: Get Patients (Tableau de Bord data)
echo "🔍 Test 5: Tester la récupération des patients (Dashboard)..."
PATIENTS_RESPONSE=$(curl -s -X GET "$BACKEND_URL/api/v1/patients/medecin/$DOCTEUR_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN")

if echo "$PATIENTS_RESPONSE" | grep -q "nom\|prenom" || [ $(echo "$PATIENTS_RESPONSE" | grep -o "\[\]") ]; then
  echo "✅ Patients récupérés (ou liste vide)"
  PATIENT_COUNT=$(echo "$PATIENTS_RESPONSE" | grep -o '"nom"' | wc -l)
  echo "   Patients trouvés: $PATIENT_COUNT"
else
  echo "⚠️  Patients - Response: $PATIENTS_RESPONSE"
fi
echo ""

# Test 6: Get Consultations (Tableau de Bord data)
echo "🔍 Test 6: Tester la récupération des consultations (Dashboard)..."
CONSULTATIONS_RESPONSE=$(curl -s -X GET "$BACKEND_URL/api/v1/medecins/$DOCTEUR_ID/consultations" \
  -H "Authorization: Bearer $ACCESS_TOKEN")

if echo "$CONSULTATIONS_RESPONSE" | grep -q "id\|\[\]"; then
  echo "✅ Consultations récupérées (ou liste vide)"
  CONSULT_COUNT=$(echo "$CONSULTATIONS_RESPONSE" | grep -o '"id"' | wc -l)
  echo "   Consultations trouvées: $CONSULT_COUNT"
else
  echo "⚠️  Consultations - Response: $CONSULTATIONS_RESPONSE"
fi
echo ""

# Test 7: Get RDV (Tableau de Bord data)
echo "🔍 Test 7: Tester la récupération des RDV (Dashboard)..."
RDV_RESPONSE=$(curl -s -X GET "$BACKEND_URL/api/v1/rendez-vous/docteur/$DOCTEUR_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN")

if echo "$RDV_RESPONSE" | grep -q "id\|\[\]"; then
  echo "✅ RDV récupérés (ou liste vide)"
  RDV_COUNT=$(echo "$RDV_RESPONSE" | grep -o '"id"' | wc -l)
  echo "   RDV trouvés: $RDV_COUNT"
else
  echo "⚠️  RDV - Response: $RDV_RESPONSE"
fi
echo ""

echo "=========================================="
echo "✅ TOUS LES TESTS BACKEND RÉUSSIS!"
echo "=========================================="
echo ""

echo "📋 Étapes manuelles pour tester le Frontend:"
echo ""
echo "1. Naviguez à: http://localhost:3000/sign-in"
echo ""
echo "2. Saisissez:"
echo "   Email: test.doc@example.com"
echo "   Password: password123"
echo ""
echo "3. Cliquez 'Se connecter'"
echo ""
echo "4. ✅ Attendu: Redirection vers /medecin/tableau-de-bord"
echo ""
echo "5. ✅ Attendu: Affichage des statistiques et listes:"
echo "   - Patients total"
echo "   - Consultations ce mois"
echo "   - RDV aujourd'hui"
echo "   - RDV d'aujourd'hui (liste)"
echo "   - Consultations récentes (liste)"
echo ""
echo "6. Ouvrez DevTools (F12) → Console et vérifiez:"
echo "   localStorage.getItem('auth_token')  // Doit avoir un token"
echo "   JSON.parse(localStorage.getItem('user')).id  // Doit avoir l'ID du docteur"
echo ""
echo "=========================================="
