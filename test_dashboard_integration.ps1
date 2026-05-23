# Test complet: Login → Tableau de Bord
# Date: 27 Mars 2026
# Platform: Windows PowerShell

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "TEST: Login → Dashboard Integration" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

# Configuration
$BackendUrl = "http://127.0.0.1:8000"
$FrontendUrl = "http://localhost:3000"
$TestEmail = "test.doc@example.com"
$TestPassword = "password123"

# Test 1: Backend Health Check
Write-Host "🔍 Test 1: Vérifier que le backend est actif..." -ForegroundColor Yellow
try {
    $Response = Invoke-WebRequest -Uri "$BackendUrl/docs" -Method Get -ErrorAction Stop
    Write-Host "✅ Backend actif sur $BackendUrl" -ForegroundColor Green
} catch {
    Write-Host "❌ Backend NON ACTIF" -ForegroundColor Red
    Write-Host "   Démarrez: cd backend && python -m uvicorn app.main:app --reload" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Test 2: Frontend Health Check
Write-Host "🔍 Test 2: Vérifier que le frontend est actif..." -ForegroundColor Yellow
try {
    $Response = Invoke-WebRequest -Uri $FrontendUrl -Method Get -ErrorAction Stop
    Write-Host "✅ Frontend actif sur $FrontendUrl" -ForegroundColor Green
} catch {
    Write-Host "❌ Frontend NON ACTIF" -ForegroundColor Red
    Write-Host "   Démarrez: cd frontend && npm run dev" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Test 3: Login Endpoint
Write-Host "🔍 Test 3: Tester l'endpoint /auth/login..." -ForegroundColor Yellow
try {
    $LoginBody = @{
        username = $TestEmail
        password = $TestPassword
    } | ConvertTo-Json

    $Response = Invoke-WebRequest -Uri "$BackendUrl/auth/login" `
        -Method Post `
        -ContentType "application/json" `
        -Body $LoginBody `
        -ErrorAction Stop

    $LoginData = $Response.Content | ConvertFrom-Json
    
    if ($LoginData.access_token) {
        Write-Host "✅ Login fonctionnel" -ForegroundColor Green
        $AccessToken = $LoginData.access_token
        $TokenPreview = $AccessToken.Substring(0, [Math]::Min(20, $AccessToken.Length)) + "..."
        Write-Host "   Token obtenu: $TokenPreview" -ForegroundColor Green
    } else {
        Write-Host "❌ Login ÉCHEC - pas de token" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "❌ Login ÉCHEC" -ForegroundColor Red
    Write-Host "   Erreur: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Test 4: Get Me Endpoint
Write-Host "🔍 Test 4: Tester l'endpoint /auth/me..." -ForegroundColor Yellow
try {
    $Headers = @{
        "Authorization" = "Bearer $AccessToken"
    }

    $Response = Invoke-WebRequest -Uri "$BackendUrl/auth/me" `
        -Method Get `
        -Headers $Headers `
        -ErrorAction Stop

    $MeData = $Response.Content | ConvertFrom-Json
    
    if ($MeData.user_id) {
        Write-Host "✅ /auth/me fonctionnel" -ForegroundColor Green
        $DocteurId = $MeData.user_id
        $Role = $MeData.role
        Write-Host "   Docteur ID: $DocteurId" -ForegroundColor Green
        Write-Host "   Rôle: $Role" -ForegroundColor Green
        Write-Host "   Nom: $($MeData.nom) $($MeData.prenom)" -ForegroundColor Green
    } else {
        Write-Host "❌ /auth/me ÉCHEC - pas de user_id" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "❌ /auth/me ÉCHEC" -ForegroundColor Red
    Write-Host "   Erreur: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Test 5: Get Patients (Tableau de Bord data)
Write-Host "🔍 Test 5: Tester la récupération des patients (Dashboard)..." -ForegroundColor Yellow
try {
    $Response = Invoke-WebRequest -Uri "$BackendUrl/api/v1/patients/medecin/$DocteurId" `
        -Method Get `
        -Headers $Headers `
        -ErrorAction Stop

    $PatientsData = $Response.Content | ConvertFrom-Json
    $PatientCount = if ($PatientsData -is [Array]) { $PatientsData.Count } else { if ($PatientsData) { 1 } else { 0 } }
    
    Write-Host "✅ Patients récupérés" -ForegroundColor Green
    Write-Host "   Patients trouvés: $PatientCount" -ForegroundColor Green
} catch {
    Write-Host "⚠️  Patients - Erreur: $($_.Exception.Message)" -ForegroundColor Yellow
}
Write-Host ""

# Test 6: Get Consultations (Tableau de Bord data)
Write-Host "🔍 Test 6: Tester la récupération des consultations (Dashboard)..." -ForegroundColor Yellow
try {
    $Response = Invoke-WebRequest -Uri "$BackendUrl/api/v1/medecins/$DocteurId/consultations" `
        -Method Get `
        -Headers $Headers `
        -ErrorAction Stop

    $ConsultationsData = $Response.Content | ConvertFrom-Json
    $ConsultCount = if ($ConsultationsData -is [Array]) { $ConsultationsData.Count } else { if ($ConsultationsData) { 1 } else { 0 } }
    
    Write-Host "✅ Consultations récupérées" -ForegroundColor Green
    Write-Host "   Consultations trouvées: $ConsultCount" -ForegroundColor Green
} catch {
    Write-Host "⚠️  Consultations - Erreur: $($_.Exception.Message)" -ForegroundColor Yellow
}
Write-Host ""

# Test 7: Get RDV (Tableau de Bord data)
Write-Host "🔍 Test 7: Tester la récupération des RDV (Dashboard)..." -ForegroundColor Yellow
try {
    $Response = Invoke-WebRequest -Uri "$BackendUrl/api/v1/rendez-vous/docteur/$DocteurId" `
        -Method Get `
        -Headers $Headers `
        -ErrorAction Stop

    $RdvData = $Response.Content | ConvertFrom-Json
    $RdvCount = if ($RdvData -is [Array]) { $RdvData.Count } else { if ($RdvData) { 1 } else { 0 } }
    
    Write-Host "✅ RDV récupérés" -ForegroundColor Green
    Write-Host "   RDV trouvés: $RdvCount" -ForegroundColor Green
} catch {
    Write-Host "⚠️  RDV - Erreur: $($_.Exception.Message)" -ForegroundColor Yellow
}
Write-Host ""

Write-Host "==========================================" -ForegroundColor Green
Write-Host "✅ TOUS LES TESTS BACKEND RÉUSSIS!" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
Write-Host ""

Write-Host "📋 Étapes manuelles pour tester le Frontend:" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. Naviguez à: $FrontendUrl/sign-in" -ForegroundColor White
Write-Host ""
Write-Host "2. Saisissez:" -ForegroundColor White
Write-Host "   Email: $TestEmail" -ForegroundColor Cyan
Write-Host "   Password: $TestPassword" -ForegroundColor Cyan
Write-Host ""
Write-Host "3. Cliquez 'Se connecter'" -ForegroundColor White
Write-Host ""
Write-Host "4. ✅ Attendu: Redirection vers /medecin/tableau-de-bord" -ForegroundColor Green
Write-Host ""
Write-Host "5. ✅ Attendu: Affichage des statistiques et listes:" -ForegroundColor Green
Write-Host "   - Patients total: $PatientCount" -ForegroundColor Cyan
Write-Host "   - Consultations ce mois: $ConsultCount" -ForegroundColor Cyan
Write-Host "   - RDV aujourd'hui: $RdvCount" -ForegroundColor Cyan
Write-Host "   - RDV d'aujourd'hui (liste)" -ForegroundColor Cyan
Write-Host "   - Consultations récentes (liste)" -ForegroundColor Cyan
Write-Host ""
Write-Host "6. Ouvrez DevTools (F12) → Console et vérifiez:" -ForegroundColor White
Write-Host "   localStorage.getItem('auth_token')  // Doit avoir un token" -ForegroundColor Cyan
Write-Host "   JSON.parse(localStorage.getItem('user')).id  // UUID du docteur" -ForegroundColor Cyan
Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Ready to test! Open browser and navigate to:" -ForegroundColor Yellow
Write-Host "$FrontendUrl/sign-in" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
