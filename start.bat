@echo off
REM Script de démarrage du Backend & Frontend simultanément

echo.
echo ========================================
echo   NavinMed - Demarrage Complet
echo ========================================
echo.

REM Démarrer le Backend dans une nouvelle fenêtre
echo [1] Demarrage Backend sur http://localhost:8000
start cmd /k "cd backend && .venv\Scripts\activate.bat && python -m uvicorn app.main:app --reload"

REM Attendre un peu que le backend démarre
timeout /t 3 /nobreak

REM Démarrer le Frontend dans une nouvelle fenêtre
echo [2] Demarrage Frontend sur http://localhost:3000
start cmd /k "cd frontend && npm run dev"

echo.
echo ========================================
echo   Services en cours de demarrage...
echo ========================================
echo.
echo Backend:  http://localhost:8000
echo Frontend: http://localhost:3000
echo Docs API: http://localhost:8000/docs
echo.
echo Appuyez sur Ctrl+C dans chaque fenetre pour arreter
echo.
pause
