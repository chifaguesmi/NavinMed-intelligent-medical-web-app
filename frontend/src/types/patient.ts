import type { Document } from "@/services/documentService";

export type PatientDetail = {
  id: string;
  nom: string;
  prenom: string;
  email?: string;
  telephone?: string;
  phone?: string;
  tel?: string;
  numero_telephone?: string;
  adresse?: string;
  address?: string;
  date_naissance?: string;
  sexe?: string;
  groupe_sanguin?: string;
  antecedents?: string;
  antecedents_medicaux?: string;
  antecedentsMedicaux?: string;
  allergies?: string;
  allergie?: string;
  allergies_connues?: string;
  maladies_chroniques?: string;
  traitements_actuels?: string;
  contact_urgence?: string;
  age?: number;
};

export type OrdonnanceLigne = {
  id?: string;
  ordonnance_id?: string;
  medicament?: string | null;
  dosage?: string | null;
  duree?: number | null;
};

export type Ordonnance = {
  id: string;
  consultation_id?: string | null;
  patient_id?: string | null;
  docteur_id?: string | null;
  date_creation?: string | null;
  notes?: string | null;

  lignes?: OrdonnanceLigne[];

  // legacy fallback for old ordonnances
  medicament?: string | null;
  dosage?: string | null;
  duree?: number | null;
};

export type DoctorProfile = {
  id?: string;
  nom?: string;
  prenom?: string;
  email?: string;
  specialite?: string;
  rpps?: string;
  ville?: string;
  adresse?: string;
  etablissement?: string;
  signature_url?: string;
  cachet_url?: string;
  signature?: string;
  cachet?: string;
  signature_path?: string;
  cachet_path?: string;
};

export type DocType = "Analyse" | "IRM" | "Rapport médical" | "Ordonnance" | "Autre";

export const DOC_TYPES: DocType[] = [
  "Analyse",
  "IRM",
  "Rapport médical",
  "Ordonnance",
  "Autre",
];

export const DOC_COLORS: Record<string, string> = {
  Analyse: "bg-blue-50 text-blue-700 border-blue-200",
  IRM: "bg-purple-50 text-purple-700 border-purple-200",
  "Rapport médical": "bg-navin-light text-navin-primary border-navin-primary/20",
  Ordonnance: "bg-green-50 text-green-700 border-green-200",
  ORDONNANCE: "bg-green-50 text-green-700 border-green-200",
  PDF: "bg-red-50 text-red-700 border-red-200",
  IMAGE: "bg-orange-50 text-orange-700 border-orange-200",
  TEXTE: "bg-slate-50 text-slate-600 border-slate-200",
  Autre: "bg-slate-50 text-slate-600 border-slate-200",
};

export type PatientDocument = Document;