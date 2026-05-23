$BackendUrl = "http://127.0.0.1:8000"

Write-Host "Step 1: Login" -ForegroundColor Yellow

$LoginBody = @{
    username = "test.doc@example.com"
    password = "password123"
} | ConvertTo-Json

$LoginResponse = Invoke-WebRequest -Uri "$BackendUrl/api/v1/auth/login" `
    -Method Post `
    -ContentType "application/json" `
    -Body $LoginBody `
    -UseBasicParsing `
    -ErrorAction Stop

$LoginData = $LoginResponse.Content | ConvertFrom-Json
$Token = $LoginData.access_token
$DocteurId = $LoginData.user_id

Write-Host "Token: $($Token.Substring(0,20))..." -ForegroundColor Green
Write-Host "Docteur ID: $DocteurId" -ForegroundColor Green

Write-Host ""
Write-Host "Step 2: Create Patient" -ForegroundColor Yellow

$PatientBody = @{
    nom = "TestPatient"
    prenom = "Test"
    email = "patient.test@example.com"
    numero_telephone = "+33612345678"
    date_naissance = "1990-05-15"
    adresse = "123 Rue Test"
    sexe = "Homme"
    groupe_sanguin = "O+"
    antecedents = "Aucun"
    docteur_id = $DocteurId
} | ConvertTo-Json

Write-Host "Payload:" -ForegroundColor Cyan
Write-Host $PatientBody -ForegroundColor Cyan

$Headers = @{
    Authorization = "Bearer $Token"
    "Content-Type" = "application/json"
}

try {
    $Response = Invoke-WebRequest -Uri "$BackendUrl/api/v1/patients" `
        -Method Post `
        -Headers $Headers `
        -Body $PatientBody `
        -UseBasicParsing `
        -ErrorAction Stop
    
    Write-Host "SUCCESS" -ForegroundColor Green
    Write-Host $Response.Content
} 
catch {
    Write-Host "FAILED" -ForegroundColor Red
    Write-Host "Status: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
    $content = $_.Exception.Response.Content.ReadAsStringAsync().Result
    Write-Host "Response: $content" -ForegroundColor Red
}
