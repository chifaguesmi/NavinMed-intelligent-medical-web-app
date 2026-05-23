#!/usr/bin/env powershell
# Script de démarrage Backend & Frontend

Write-Host "╔════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║   NavinMed - Démarrage Complet        ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Chemins
$backendPath = Join-Path $PSScriptRoot "backend"
$frontendPath = Join-Path $PSScriptRoot "frontend"

Write-Host "📂 Backend path: $backendPath" -ForegroundColor Green
Write-Host "📂 Frontend path: $frontendPath" -ForegroundColor Green
Write-Host ""

# Démarrer Backend
Write-Host "🚀 [1] Démarrage Backend (Port 8000)..." -ForegroundColor Yellow
$backendScript = @"
cd '$backendPath'
`.\venv\Scripts\Activate.ps1
Write-Host "Backend démarré sur http://localhost:8000 ✅" -ForegroundColor Green
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
"@

Start-Process powershell -ArgumentList "-NoExit", "-Command", $backendScript -WindowStyle Normal

# Attendre un moment
Start-Sleep -Seconds 3

# Démarrer Frontend
Write-Host "🚀 [2] Démarrage Frontend (Port 3000)..." -ForegroundColor Yellow
$frontendScript = @"
cd '$frontendPath'
Write-Host "Frontend démarrage en cours..." -ForegroundColor Cyan
npm run dev
"@

Start-Process powershell -ArgumentList "-NoExit", "-Command", $frontendScript -WindowStyle Normal

# Afficher le résumé
Write-Host ""
Write-Host "╔════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║      Services en cours de démarrage    ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""
Write-Host "✅ Backend:  http://localhost:8000" -ForegroundColor Cyan
Write-Host "✅ Frontend: http://localhost:3000" -ForegroundColor Cyan
Write-Host "📚 API Docs: http://localhost:8000/docs" -ForegroundColor Cyan
Write-Host ""
Write-Host "⏳ Patientez quelques secondes pour que les serveurs démarrent..." -ForegroundColor Yellow
Write-Host ""

# Ouvrir dans le navigateur
Write-Host "🌐 Ouverture du frontend dans le navigateur..." -ForegroundColor Cyan
Start-Sleep -Seconds 2
Start-Process "http://localhost:3000"
