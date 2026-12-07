import api from "@/lib/api";

export interface MedicationSuggestion {
  name: string;
  generic_name: string;
  dosage: string | null;
  frequency: string | null;
  duration_days: number | null;
  justification: string;
  confidence_score: number;
  source: string;
  added_by_ai: boolean;
  priority: string | null;
  priority_label: string | null;
}

export interface AlertDetail {
  type: string;
  severity: "info" | "warning" | "danger" | "critical";
  message: string;
  alternative: string | null;
}

export interface MlScore {
  medication: string;
  ml_score: number;
  ml_adapted: boolean;
  ml_model: string;
}

export interface MlInsights {
  ml_model: string;
  ml_scores: MlScore[];
  ml_top_pick: string | null;
  ml_available: boolean;
  device: string;
}

export interface RecommendationResponse {
  suggestions: MedicationSuggestion[];
  alerts: AlertDetail[];
  safe_to_prescribe: boolean;
  summary: string;
  ml_insights: MlInsights | null;
}

export interface RecommendationRequest {
  patient_id: string;
  consultation_id: string;
  docteur_id: string;
  symptoms: string;
  current_meds: string[];
}

// Retry helper with exponential backoff
async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 1000,
  maxDelayMs: number = 10000
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt < maxRetries) {
        const delayMs = Math.min(baseDelayMs * Math.pow(2, attempt), maxDelayMs);
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError || new Error("Request failed after retries");
}

// Fallback response when all retries fail
function getFallbackResponse(): RecommendationResponse {
  return {
    suggestions: [],
    alerts: [
      {
        type: "system_error",
        severity: "danger",
        message: "Recommandations non disponibles — veuillez réessayer ou contactez le support.",
        alternative: null,
      }
    ],
    safe_to_prescribe: false,
    summary: "Erreur système — service temporairement indisponible",
    ml_insights: null,
  };
}

export async function getRecommendations(
  payload: RecommendationRequest
): Promise<RecommendationResponse> {
  return withRetry(
    async () => {
      const response = await api.post("/ai/recommend", payload, { timeout: 45000 });
      return response.data;
    },
    3,
    1000,
    10000
  ).catch(() => getFallbackResponse());
}

export async function syncAlerts(): Promise<{ message: string; nouvelles_alertes: number }> {
  const response = await api.post("/ai/sync-alerts");
  return response.data;
}

