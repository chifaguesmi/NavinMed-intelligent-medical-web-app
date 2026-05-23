export interface Patient {
  id: string;
  name: string;
  age: number;
  gender?: 'M' | 'F' | 'Other';
  medicalHistory?: string[];
}

export interface Consultation {
  id: string;
  patient: Patient;
  specialty: string;
  symptoms: string[];
  diagnosis?: string;
  recommendations?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MedicalDecision {
  id: string;
  consultationId: string;
  decision: string;
  reasoning: string;
  confidence: number;
  alternatives?: string[];
}
