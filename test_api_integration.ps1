# Test API Integration
$baseUrl = "http://127.0.0.1:8000/api/v1"

Write-Host "Test des Endpoints API" -ForegroundColor Cyan

# Test 1: Lister tous les medecins
Write-Host "`nTest: GET /medecins" -ForegroundColor Yellow
$response = Invoke-WebRequest -Uri "$baseUrl/medecins" -EA SilentlyContinue
Write-Host "Status: $($response.StatusCode)" -ForegroundColor Green
try {
    $data = $response.Content | ConvertFrom-Json
    Write-Host "Reponse recu" -ForegroundColor Green
}
catch {
    Write-Host "Erreur: $($_.Exception.Message)" -ForegroundColor Red
}
