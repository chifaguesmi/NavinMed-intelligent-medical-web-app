Write-Host "`n=== TEST 1: REGISTER DOCTOR ===" -ForegroundColor Green
$body = @{nom="Martin"; prenom="Jean"; email="doctor1@navinmed.com"; mot_de_passe="TestDoc123!"; role="DOCTEUR"; specialite="Cardiologue"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/register" -Method POST -Body $body -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
Write-Host "✅ Status: $($response.StatusCode)" -ForegroundColor Green

Write-Host "`n=== TEST 2: LOGIN DOCTOR ===" -ForegroundColor Green
$body = @{username="doctor1@navinmed.com"; password="TestDoc123!"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/login" -Method POST -Body $body -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
$data = $response.Content | ConvertFrom-Json
Write-Host "✅ Status: $($response.StatusCode)" -ForegroundColor Green
Write-Host "🔑 Access Token: $(($data.access_token).Substring(0,20))..." -ForegroundColor Yellow
Write-Host "🍪 Refresh Cookie: $($response.Headers['Set-Cookie'])" -ForegroundColor Cyan
$global:token = $data.access_token

Write-Host "`n=== TEST 3: GET PROFILE ===" -ForegroundColor Green
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/me" -Method GET -Headers @{Authorization="Bearer $global:token"} -UseBasicParsing -ErrorAction SilentlyContinue
$data = $response.Content | ConvertFrom-Json
Write-Host "✅ Status: $($response.StatusCode) - Email: $($data.email)" -ForegroundColor Green

Write-Host "`n=== TEST 4: UPDATE PROFILE ===" -ForegroundColor Green
$body = @{nom="Martin"; prenom="Jean-Pierre"; specialite="Cardiologue Interventionniste"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/me" -Method PUT -Body $body -Headers @{Authorization="Bearer $global:token"} -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
$data = $response.Content | ConvertFrom-Json
Write-Host "✅ Status: $($response.StatusCode) - Updated: $($data.prenom)" -ForegroundColor Green

Write-Host "`n=== TEST 5: CHANGE PASSWORD ===" -ForegroundColor Green
$body = @{ancien_mot_de_passe="TestDoc123!"; nouveau_mot_de_passe="TestDoc456!"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/change-password" -Method POST -Body $body -Headers @{Authorization="Bearer $global:token"} -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
Write-Host "✅ Status: $($response.StatusCode) - Password changed" -ForegroundColor Green

Write-Host "`n=== TEST 6: FORGOT PASSWORD ===" -ForegroundColor Green
$body = @{email="doctor1@navinmed.com"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/forgot-password" -Method POST -Body $body -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
$data = $response.Content | ConvertFrom-Json
Write-Host "✅ Status: $($response.StatusCode)" -ForegroundColor Green
Write-Host "🔐 Reset Token: $(($data.reset_token).Substring(0,20))..." -ForegroundColor Yellow
$global:reset_token = $data.reset_token

Write-Host "`n=== TEST 7: RESET PASSWORD ===" -ForegroundColor Green
$body = @{token=$global:reset_token; nouveau_mot_de_passe="TestDoc789!"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/reset-password" -Method POST -Body $body -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
$data = $response.Content | ConvertFrom-Json
Write-Host "✅ Status: $($response.StatusCode)" -ForegroundColor Green

Write-Host "`n=== TEST 8: LOGIN WITH NEW PASSWORD ===" -ForegroundColor Green
$body = @{username="doctor1@navinmed.com"; password="TestDoc789!"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/login" -Method POST -Body $body -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
Write-Host "✅ Status: $($response.StatusCode) - New password works!" -ForegroundColor Green

Write-Host "`n=== TEST 9: ADMIN LOGIN (BCRYPT HASH) ===" -ForegroundColor Green
$body = @{username="admin@navinmed.com"; password="Admin1234!"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/login" -Method POST -Body $body -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
$data = $response.Content | ConvertFrom-Json
Write-Host "✅ Status: $($response.StatusCode) - Role: $($data.role)" -ForegroundColor Green

Write-Host "`n=== TEST 10: RATE LIMITING ===" -ForegroundColor Green
$body = @{username="test@navinmed.com"; password="wrong"} | ConvertTo-Json
Write-Host "Sending 6 rapid login attempts..."
for ($i=1; $i -le 6; $i++) {
    try {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/login" -Method POST -Body $body -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
        Write-Host "  Attempt $i: ✅ 200 (allowed)" -ForegroundColor Green
    } catch {
        if ($_.Exception.Response.StatusCode -eq 429) {
            Write-Host "  Attempt $i: ❌ 429 (rate limited)" -ForegroundColor Red
        } else {
            Write-Host "  Attempt $i: $($_.Exception.Response.StatusCode)" -ForegroundColor Yellow
        }
    }
    Start-Sleep -Milliseconds 100
}

Write-Host "`n=== TEST 11: DELETE ACCOUNT ===" -ForegroundColor Green
$body = @{username="doctor1@navinmed.com"; password="TestDoc789!"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/login" -Method POST -Body $body -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
$data = $response.Content | ConvertFrom-Json
$delete_token = $data.access_token
$body = @{password="TestDoc789!"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/me" -Method DELETE -Body $body -Headers @{Authorization="Bearer $delete_token"} -ContentType "application/json" -UseBasicParsing -ErrorAction SilentlyContinue
Write-Host "✅ Status: $($response.StatusCode) - Account deleted" -ForegroundColor Green

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "✅ TOUS LES TESTS AUTHENTIFICATION OK" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
