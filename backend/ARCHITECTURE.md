# Architecture navin-medical-app

## Vue d'ensemble

Application Web Intelligente d'Aide à la Pratique Médicale pour Médecins et Dentistes.

**Stack technique:**
- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend:** FastAPI, Python 3.11+

## Structure du projet

```
navin-medical-app/
├── frontend/                 # Application Next.js
│   ├── src/
│   │   └── app/             # App Router (Next.js 15)
│   │       ├── layout.tsx   # Layout principal
│   │       ├── page.tsx      # Page d'accueil
│   │       ├── globals.css   # Styles globaux + Tailwind
│   │       ├── consultation/
│   │       │   └── page.tsx  # Page de consultation
│   │       └── aide-decision/
│   │           └── page.tsx  # Page d'aide à la décision
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.ts
│   ├── next.config.ts        # Proxy API vers backend
│   └── postcss.config.mjs
│
└── backend/                  # API FastAPI
    ├── app/
    │   ├── main.py          # Point d'entrée FastAPI
    │   ├── core/
    │   │   └── config.py    # Configuration (settings)
    │   └── api/
    │       ├── router.py    # Routeur principal API
    │       └── routes/
    │           └── medical.py  # Routes médicales
    └── requirements.txt
```

## Architecture Frontend (Next.js)

### Structure App Router
- **`app/layout.tsx`**: Layout racine avec métadonnées et fonts
- **`app/page.tsx`**: Page d'accueil avec présentation
- **`app/consultation/page.tsx`**: Formulaire de création de consultation
- **`app/aide-decision/page.tsx`**: Interface d'aide à la décision

### Configuration
- **Tailwind CSS**: Thème personnalisé avec couleurs NavinMed
- **TypeScript**: Configuration stricte
- **Proxy API**: `next.config.ts` redirige `/api/*` vers `http://localhost:8000/api/*`

## Architecture Backend (FastAPI)

### Structure modulaire
```
app/
├── main.py              # Application FastAPI principale
├── core/                # Configuration et utilitaires
│   └── config.py        # Settings (Pydantic Settings)
└── api/                 # Routes API
    ├── router.py        # Agrégation des routeurs
    └── routes/
        └── medical.py   # Endpoints médicaux
```

### Endpoints API

**Base URL:** `http://localhost:8000/api/v1`

- `GET /health` - Health check
- `GET /api/v1/medical/specialites` - Liste des spécialités
- `POST /api/v1/medical/consultation/summary` - Créer résumé consultation
- `POST /api/v1/medical/aide-decision` - Aide à la décision

### CORS
Configuré pour accepter les requêtes depuis `http://localhost:3000`

## Communication Frontend ↔ Backend

1. **Frontend** fait des requêtes vers `/api/v1/*`
2. **Next.js proxy** (`next.config.ts`) redirige vers `http://localhost:8000/api/v1/*`
3. **FastAPI** traite les requêtes et retourne JSON

## Démarrage

### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Linux/Mac
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev  # Démarre sur http://localhost:3000
```

## Points d'extension futurs

- **Base de données**: Ajouter SQLAlchemy + PostgreSQL
- **Authentification**: JWT avec FastAPI
- **IA/ML**: Intégrer modèle d'aide à la décision
- **Tests**: Unit tests (pytest) + E2E (Playwright)
