import type { MavenmagnetDashboardData } from "../../types/customerIntelligence";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "https://voice-cust.onrender.com";

export async function fetchModels(): Promise<{ car_model: string; reviewCount: number }[]> {
  const res = await fetch(`${API_BASE}/api/models`);
  if (!res.ok) throw new Error(`Failed to fetch models: ${res.status}`);
  return res.json();
}

export async function fetchDashboard(
  carModel?: string,
  cutoffDate?: string
): Promise<MavenmagnetDashboardData> {
  const params = new URLSearchParams();
  if (carModel) params.set("car_model", carModel);
  if (cutoffDate) params.set("cutoff_date", cutoffDate);
  const res = await fetch(`${API_BASE}/api/dashboard?${params.toString()}`);
  if (!res.ok) throw new Error(`Failed to fetch dashboard: ${res.status}`);
  return res.json();
}

export interface ReviewRow {
  id: string;
  brand: string;
  car_model: string;
  source: string;
  source_url: string;
  date_posted: string;
  text_cleaned: string;
  sentiment_label: string;
  sentiment_score: number;
  detected_aspects: string; // JSON-encoded string array
}

export async function fetchReviews(filters: {
  car_model?: string;
  source?: string;
  sentiment_label?: string;
  q?: string;
  page?: number;
  page_size?: number;
}): Promise<{ total: number; page: number; page_size: number; results: ReviewRow[] }> {
  const params = new URLSearchParams(
    Object.entries(filters).reduce((acc, [k, v]) => {
      if (v !== undefined && v !== null && v !== "") acc[k] = String(v);
      return acc;
    }, {} as Record<string, string>)
  );
  const res = await fetch(`${API_BASE}/api/reviews?${params.toString()}`);
  if (!res.ok) throw new Error(`Failed to fetch reviews: ${res.status}`);
  return res.json();
}

export async function ingestFile(file: File): Promise<{ status: string; rows_ingested: number }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/api/ingest`, { method: "POST", body: formData });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Failed to ingest file: ${res.status}`);
  }
  return res.json();
}

/**
 * Downloads the live dashboard as a .pptx deck via GET /api/export/ppt.
 * Fetched as a blob (rather than just pointing an <a href> at the URL) so
 * we can surface a real error message if the backend fails, instead of the
 * browser silently navigating to a JSON error response.
 */
export async function exportPpt(carModel?: string, cutoffDate?: string): Promise<void> {
  const params = new URLSearchParams();
  if (carModel) params.set("car_model", carModel);
  if (cutoffDate) params.set("cutoff_date", cutoffDate);
  const res = await fetch(`${API_BASE}/api/export/ppt?${params.toString()}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Failed to export PPT: ${res.status}`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `voc_analysis_${(carModel || "all_models").replace(/\s+/g, "_")}.pptx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
