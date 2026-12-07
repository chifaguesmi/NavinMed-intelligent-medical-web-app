import { icon } from "leaflet";
import { Bell, Bot, CalendarCheck, FileText, Home, MessageCircle, Stethoscope, User, Users } from "lucide-react";

export const APP_NAME = "NavinMed";
export const APP_DESCRIPTION = "Votre plateforme médicale de confiance";

export const SPECIALITES = [
  "Médecine Générale",
  "Dentisterie",
  "Cardiologie",
  "Dermatologie",
  "Pédiatrie",
  "Ophtalmologie",
  "Neurologie",
  "Gynécologie",
];

export const DOCTORS_BY_SPECIALITE: Record<string, string[]> = {
  "Médecine Générale": ["Dr. Martin Dupuis", "Dr. Sophie Bernard", "Dr. Paul Leroy"],
  "Dentisterie": ["Dr. Claire Fontaine", "Dr. Ahmed Benali"],
  "Cardiologie": ["Dr. Jean-Pierre Moreau", "Dr. Isabelle Petit"],
  "Dermatologie": ["Dr. Laura Simon", "Dr. Marc Dubois"],
  "Pédiatrie": ["Dr. Nathalie Garnier", "Dr. Thomas Richard"],
  "Ophtalmologie": ["Dr. Émile Rousseau", "Dr. Fatima Zahra"],
  "Neurologie": ["Dr. Pierre Lambert", "Dr. Anne Lefebvre"],
  "Gynécologie": ["Dr. Marie Chevalier", "Dr. Sandra Morin"],
};

// Hospital mock data per specialite
const HOPITAUX: Record<string, string> = {
  "Médecine Générale": "Hôpital Saint-Louis",
  "Dentisterie": "Clinique du Sourire",
  "Cardiologie": "Hôpital Lariboisière",
  "Dermatologie": "Clinique Beauté Santé",
  "Pédiatrie": "Hôpital Necker",
  "Ophtalmologie": "Centre Visuel Paris",
  "Neurologie": "Hôpital de la Salpêtrière",
  "Gynécologie": "Clinique des Femmes",
};

// Auto-generate MOCK_DOCTORS from DOCTORS_BY_SPECIALITE
export const MOCK_DOCTORS = Object.entries(DOCTORS_BY_SPECIALITE).flatMap(
  ([specialite, doctors], i) =>
    doctors.map((nom, j) => ({
      id: i * 10 + j,
      nom,
      specialite,
      hopital: HOPITAUX[specialite],
      experience: `${10 + j * 3} ans`,
    }))
);

export const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

export const DAYS = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"];

export const NAV_LINKS = [
  { label: "Accueil", href: "/" },
  { label: "À propos de nous", href: "/about" },
  { label: "Nos Médecins", href: "/medecins" },
  { label: "Centre d'aide", href: "/aide" },
  { label: "Nos spécialités", href: "/specialites" },
  { label: "Contact", href: "/contact" },
];

export const LEGAL_LINKS = [
  { label: "Confidentialité", href: "/confidentialite" },
  { label: "Cookies", href: "/cookies" },
];

export const SIDEBAR_LINKS = [
  { icon: User, label: "Mon profil", href: "/medecin/profil" },
  { icon: Users, label: "Assistants", href: "/medecin/assistants" },
  { icon: Home, label: "Tableau de bord", href: "/medecin/tableau-de-bord" },
  { icon: FileText, label: "Fiches patients", href: "/medecin/patients" },
  { icon: Stethoscope, label: "Consultations", href: "/medecin/consultations" },
  { icon: CalendarCheck, label: "Rendez-vous", href: "/medecin/rendez-vous" },
  { icon: Bot, label: "Assistant IA", href: "/medecin/ai-assistant" },
  { icon: Bell, label: "Notifications", href: "/medecin/notifications" },
  { icon: MessageCircle, label: "Messages", href: "/medecin/messages" },
];

export const CONNECTED_USER = {
  nom: "Dr. Julien Martin",
};

export const MOCK_MEDECIN = {
  nom: "Dr. Julien Martin",
  specialite: "Médecin généraliste",
  hopital: "Hôpital Santé Avenir",
  email: "julien.martin@navinmed.fr",
  telephone: "+33 6 12 34 56 78",
  adresse: "15 Rue de la Santé, 75005 Paris",
  rpps: "1234567890",
  ordre: "Paris",
  experience: "15 ans",
  description: "Médecine générale – Suivi santé",
};

export const MOCK_DATA = {
  reference: "MCORE-8829-XJ",
  patient: {
    nom: "Jean Dupont",
    email: "jean.dupont@email.com",
    telephone: "06 12 34 56 78",
  },
  rendezVous: {
    medecin: "Dr. Martin",
    specialite: "Médecine Générale",
    date: "Mercredi 24 Octobre à 14:30",
  },
  cabinet: {
    nom: "Centre Médical MediCore",
    adresse: "12 Avenue de la Santé",
    ville: "75000 Paris",
    mapsUrl: "#",
  },
};

export const NOTIFICATIONS = [
  {
    id: 1,
    icon: "calendar",
    title: "Nouveau rendez-vous !",
    description: "Ahmed Ben Ali - 10:00 AM",
    time: "il y a 5 min",
    read: false,
  },
  {
    id: 2,
    icon: "info",
    title: "Rendez-vous dans 30 min",
    description: "Sara Fatmi",
    time: "il y a 10 min",
    read: false,
  },
  {
    id: 3,
    icon: "check",
    title: "Rapport prêt",
    description: "Sandra Dupond",
    time: "il y a 20 min",
    read: true,
  },
  {
    id: 4,
    icon: "message",
    title: "Nouveau message",
    description: "Dr. Lefebvre",
    time: "il y a 30 min",
    read: true,
  },
  {
    id: 5,
    icon: "alert",
    title: "Résultats urgents",
    description: "Patient: Marc Leroy",
    time: "il y a 1h",
    read: false,
  },
  {
    id: 6,
    icon: "document",
    title: "Document ajouté",
    description: "Dossier Jean Dupont",
    time: "il y a 2h",
    read: true,
  },
];

// Add this to your src/lib/constants.ts

export const MESSAGES = [
  {
    id: 1,
    nom: "Luis Godet",
    role: "chirurgien",
    preview: "Avez-vous reçu le dossier ?",
    time: "25 min",
    unread: false,
  },
  {
    id: 2,
    nom: "Victoria Jolivet",
    role: "secretaire",
    preview: "Le patient est arrivé pour son rendez-vous.",
    time: "30 min",
    unread: true,
  },
  {
    id: 3,
    nom: "François Laborde",
    role: "chirurgien",
    preview: "Le rapport est prêt pour votre validation.",
    time: "5j",
    unread: false,
  },
];

// Mock coordinates for each hospital
export const HOSPITAL_COORDS: Record<string, [number, number]> = {
  "Hôpital Saint-Louis": [48.8737, 2.3654],
  "Clinique du Sourire": [48.8566, 2.3522],
  "Hôpital Lariboisière": [48.8763, 2.3554],
  "Clinique Beauté Santé": [48.8690, 2.3312],
  "Hôpital Necker": [48.8449, 2.3157],
  "Centre Visuel Paris": [48.8600, 2.3400],
  "Hôpital de la Salpêtrière": [48.8395, 2.3625],
  "Clinique des Femmes": [48.8520, 2.3300],
};