export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface ConsultationRequest {
  patientName: string;
  patientAge: number;
  specialty: string;
  symptoms: string;
}

export interface ConsultationResponse {
  id: string;
  patientName: string;
  patientAge: number;
  specialty: string;
  symptoms: string;
  createdAt: string;
}
