import { analyzeBloodSmearImage } from '../lib/visionEngine';
import { AnalysisResult, PreprocessingOptions } from '../types/hematology';

export interface AnalyzeRequest {
  imageSrc: string;
  imageName: string;
  file?: File;
}

export interface AnalyzeResponsePayload {
  originalDataUrl: string;
  preprocessedDataUrl: string;
  result: AnalysisResult;
}

const DEFAULT_PREPROCESSING: PreprocessingOptions = {
  targetSize: 800,
  normalize: true,
  contrastEnhancement: true,
};

/**
 * Model Inference API boundary.
 *
 * Currently routes to the client-side simulated/CV detector so the dashboard works
 * end-to-end without a backend. To connect a live FastAPI + YOLOv8 server, pass
 * `VITE_API_BASE_URL` (e.g. http://localhost:8000) or replace this body with a
 * direct `fetch('/api/analyze', { method: 'POST', body: formData })`.
 */
export async function analyzeBloodSmear(
  request: AnalyzeRequest
): Promise<AnalyzeResponsePayload> {
  const fastApiBaseUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL)
      : undefined;

  return analyzeBloodSmearImage({
    imageSrc: request.imageSrc,
    imageName: request.imageName,
    file: request.file,
    preprocessing: DEFAULT_PREPROCESSING,
    fastApiBaseUrl,
  });
}
