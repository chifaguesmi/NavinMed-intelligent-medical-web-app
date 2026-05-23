# navin-medical-app

**Application Web Intelligente d'Aide à la Pratique Médicale pour Médecins et Dentistes**

## Architecture

```
navin-medical-app/
├── frontend/          # Next.js + Tailwind CSS
│   └── src/app/      # Pages (App Router)
└── backend/           # FastAPI
    └── app/          # Application Python
```

## Technologies

- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend:** FastAPI, Python 3.11+

## Installation

### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Documentation

Voir [ARCHITECTURE.md](./ARCHITECTURE.md) pour les détails de l'architecture.
# navin-medical-app
