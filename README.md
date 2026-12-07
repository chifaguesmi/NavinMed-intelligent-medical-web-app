# NavinMed

Application web intelligente d'aide à la pratique médicale pour médecins et dentistes.

## Stack

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS (`frontend/`)
- **Backend:** FastAPI, SQLAlchemy, Alembic, PostgreSQL (`backend/`)
- **IA / RAG:** Supabase (pgvector) + Gemini ; recommandation médicaments (XGBoost/TF-IDF dans `ml/`)

## Structure

```
frontend/   Next.js (App Router) - src/app, components, services, lib
backend/    FastAPI - app/{api,services,repositories,models,schemas}, alembic/
ml/         Entraînement du modèle de recommandation
```

## Démarrage

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows  (Linux/macOS: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env          # puis remplir les vraies valeurs (jamais commité)
alembic upgrade head
python seed_admin.py            # crée le compte admin (ADMIN_EMAIL / ADMIN_PASSWORD du .env)
uvicorn app.main:app --reload   # http://localhost:8000/docs
```

> `SECRET_KEY` doit faire 32 caractères minimum, sinon le backend refuse de démarrer
> (sauf `DEBUG=True` en local). Générer : `python -c "import secrets; print(secrets.token_urlsafe(48))"`

### 2. Frontend
```bash
cd frontend
npm install
npm run dev                     # http://localhost:3000
```
Variable optionnelle : `NEXT_PUBLIC_API_URL` (défaut `http://127.0.0.1:8000`).

Ou lancer les deux d'un coup sous Windows : `start.bat`.

## Sécurité

- Ne jamais commiter `.env`, `token.txt` ni le dossier `backend/uploads/` (photos et documents patients).
- Les scripts de test à la racine utilisent des comptes de test uniquement ; ne pas les exécuter sur une base réelle.

## Documentation

Voir [ARCHITECTURE.md](./ARCHITECTURE.md) et [frontend/FRONTEND_ARCHITECTURE.md](./frontend/FRONTEND_ARCHITECTURE.md).
