# Architecture Frontend NavinMed

## Structure des dossiers

```
frontend/
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── layout.tsx           # Layout principal
│   │   ├── page.tsx              # Page d'accueil
│   │   ├── globals.css           # Styles globaux + Tailwind
│   │   ├── consultation/
│   │   │   └── page.tsx          # Page consultation
│   │   └── aide-decision/
│   │       └── page.tsx          # Page aide à la décision
│   │
│   ├── components/               # Composants React
│   │   ├── ui/                   # Composants UI réutilisables
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Textarea.tsx
│   │   │   ├── Select.tsx
│   │   │   └── Badge.tsx
│   │   │
│   │   ├── layout/               # Composants de layout
│   │   │   ├── Header.tsx
│   │   │   └── Footer.tsx
│   │   │
│   │   └── medical/              # Composants métier médicaux
│   │       ├── ConsultationForm.tsx
│   │       └── AideDecisionForm.tsx
│   │
│   ├── lib/                      # Bibliothèques et utilitaires
│   │   ├── utils.ts              # Fonctions utilitaires (cn, etc.)
│   │   ├── api.ts                # Client API pour FastAPI
│   │   └── constants.ts          # Constantes de l'application
│   │
│   ├── hooks/                    # React Hooks personnalisés
│   │   ├── useApi.ts             # Hook pour appels API
│   │   └── useForm.ts            # Hook pour gestion de formulaires
│   │
│   ├── types/                    # Types TypeScript
│   │   ├── api.ts                # Types pour les réponses API
│   │   └── medical.ts            # Types métier médicaux
│   │
│   └── utils/                    # Utilitaires supplémentaires
│       ├── validation.ts         # Fonctions de validation
│       └── formatters.ts         # Formatage de données
│
├── public/                       # Assets statiques
│   ├── images/
│   └── icons/
│
├── package.json
├── tsconfig.json
├── tailwind.config.ts           # Configuration Tailwind complète
├── next.config.ts               # Configuration Next.js
├── postcss.config.mjs
└── .eslintrc.json
```

## Configuration Tailwind

**tailwind.config.ts** inclut :
- Couleurs personnalisées NavinMed (primary, secondary, accent, etc.)
- Fonts (Geist Sans & Mono)
- Spacing personnalisés
- Shadows personnalisées
- Border radius étendus

**globals.css** inclut :
- Classes utilitaires Tailwind (@tailwind directives)
- Classes composants personnalisées (@layer components) :
  - `.btn-navin`, `.btn-navin-outline`, `.btn-navin-ghost`
  - `.card-navin`, `.card-navin-elevated`
  - `.input-navin`, `.textarea-navin`, `.select-navin`
  - `.label-navin`
  - `.badge-navin`, `.badge-navin-primary`

## Organisation des composants

### UI Components (`components/ui/`)
Composants de base réutilisables :
- Button (variants: primary, outline, ghost)
- Card (variants: default, elevated)
- Input, Textarea, Select
- Badge

### Layout Components (`components/layout/`)
Composants de structure :
- Header (navigation principale)
- Footer

### Medical Components (`components/medical/`)
Composants métier spécifiques :
- ConsultationForm
- AideDecisionForm

## Libs (`lib/`)

- **utils.ts** : Fonction `cn()` pour combiner classes Tailwind
- **api.ts** : Client API avec fetch wrapper
- **constants.ts** : Constantes (endpoints, spécialités, etc.)

## Hooks (`hooks/`)

- **useApi.ts** : Hook pour appels API avec gestion d'état
- **useForm.ts** : Hook pour gestion de formulaires avec validation

## Types (`types/`)

- **api.ts** : Types pour les réponses FastAPI
- **medical.ts** : Types métier (Consultation, Patient, etc.)
