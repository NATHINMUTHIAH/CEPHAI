import type {
  AnalysisStatusResponse,
  HealthResponse,
  ModelsStatusResponse,
} from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status})`;
  let code: string | undefined;
  try {
    const body = await res.json();
    if (typeof body?.error === 'string') message = body.error;
    else if (typeof body?.detail === 'string') message = body.detail;
    if (typeof body?.code === 'string') code = body.code;
  } catch {
    // Keep fallback status message
  }
  return new ApiError(message, res.status, code);
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export async function fetchModelsStatus(): Promise<ModelsStatusResponse> {
  const res = await fetch(`${API_BASE}/models`);
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export async function uploadForAnalysis(file: File): Promise<AnalysisStatusResponse> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE}/analyze`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export async function fetchAnalysis(analysisId: string): Promise<AnalysisStatusResponse> {
  const res = await fetch(`${API_BASE}/analysis/${encodeURIComponent(analysisId)}`);
  if (!res.ok) throw await parseErrorResponse(res);
  return res.json();
}

export async function deleteAnalysis(analysisId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/analysis/${encodeURIComponent(analysisId)}`, {
    method: 'DELETE',
  });
  if (!res.ok && res.status !== 404) {
    throw await parseErrorResponse(res);
  }
}

export function getAnalysisImageUrl(analysisId: string): string {
  return `${API_BASE}/image/${encodeURIComponent(analysisId)}`;
}

export function getExportUrl(analysisId: string, format: 'csv' | 'json'): string {
  return `${API_BASE}/export/${encodeURIComponent(analysisId)}?format=${format}`;
}

export async function downloadExport(analysisId: string, format: 'csv' | 'json'): Promise<void> {
  const res = await fetch(getExportUrl(analysisId, format));
  if (!res.ok) throw await parseErrorResponse(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download =
    format === 'csv'
      ? `cephai_landmark_report_${analysisId.slice(0, 8)}.csv`
      : `cephai_reliability_report_${analysisId.slice(0, 8)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
