# Test Patient Creation Endpoint
# Date: 27 Mars 2026

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "TEST: Create Patient POST /patients" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Login
Write-Host "Step 1: Login to get token..." -ForegroundColor Yellow
$LoginBody = @{
    username = "test.doc@example.com"
    password = "password123"
} | ConvertTo-Json

try {
    $LoginResponse = Invoke-WebRequest -Uri "http://127.0.0.1:8000/auth/login" `
        -Method Post `
        -ContentType "application/json" `
        -Body $LoginBody `
        -ErrorAction Stop
    
    $LoginData = $LoginResponse.Content | ConvertFrom-Json
    $Token = $LoginData.access_token
    $DocteurId = $LoginData.user_id
    
    Write-Host "✅ Login successful" -ForegroundColor Green
    Write-Host "   Token: $($Token.Substring(0, 20))..." -ForegroundColor Green
    Write-Host "   Docteur ID: $DocteurId" -ForegroundColor Green
} catch {
    Write-Host "❌ Login failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Step 2: Create Patient
Write-Host "Step 2: Create patient..." -ForegroundColor Yellow

$PatientBody = @{
    nom = "TestPatient"
    prenom = "Test"
    email = "patient.test@example.com"
    numero_telephone = "+33612345678"
    date_naissance = "1990-05-15"
    adresse = "123 Rue de Test, Paris"
    sexe = "Homme"
    groupe_sanguin = "O+"
    antecedents = "Aucun"
    docteur_id = $DocteurId
} | ConvertTo-Json

Write-Host "📤 Sending data:" -ForegroundColor Cyan
Write-Host ($PatientBody | ConvertFrom-Json | ConvertTo-Json -Depth 10) -ForegroundColor Cyan
Write-Host ""

$Headers = @{
    "Authorization" = "Bearer $Token"
    "Content-Type" = "application/json"
}

try {
    $Response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/patients" `
        -Method Post `
        -Headers $Headers `
        -Body $PatientBody `
        -ErrorAction Stop
    
    $PatientData = $Response.Content | ConvertFrom-Json
    
    Write-Host "✅ Patient created successfully!" -ForegroundColor Green
    Write-Host "   Patient ID: $($PatientData.id)" -ForegroundColor Green
    Write-Host "   Name: $($PatientData.nom) $($PatientData.prenom)" -ForegroundColor Green
    Write-Host "   Email: $($PatientData.email)" -ForegroundColor Green
} catch {
    Write-Host "❌ Patient creation failed" -ForegroundColor Red
    Write-Host "   Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
    Write-Host "   Message: $($_.Exception.Message)" -ForegroundColor Red
    
    try {
        $ErrorContent = $_.Exception.Response.Content.ReadAsStringAsync().Result
        $ErrorData = $ErrorContent | ConvertFrom-Json
        Write-Host "   Detail: $($ErrorData.detail)" -ForegroundColor Red
        Write-Host "   Full Error:" -ForegroundColor Red
        Write-Host ($ErrorData | ConvertTo-Json) -ForegroundColor Red
    } catch {
        Write-Host "   Error body: $ErrorContent" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "Test Complete" -ForegroundColor Cyan
