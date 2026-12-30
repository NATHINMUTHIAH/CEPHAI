export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';
export type StageStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
export type JobStatus = 'queued' | 'processing' | 'completed' | 'rejected' | 'failed';

export interface StageInfo {
  key: string;
  label: string;
  status: StageStatus;
  message: string | null;
  elapsed_ms: number | null;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  disclaimer: string;
  detector_ready: boolean;
  stage0_ready: boolean;
  risk_model_ready: boolean;
  geometry_engine_ready: boolean;
  experimental_model_ready: boolean;
  biomedclip_loaded: boolean;
  onnx_providers: string[];
}

export interface ModelComponentStatus {
  name: string;
  available: boolean;
  details: Record<string, unknown>;
}

export interface ModelsStatusResponse {
  disclaimer: string;
  components: ModelComponentStatus[];
  canonical_landmark_count: number;
  evaluated_landmark_count: number;
  excluded_from_experimental_scoring: string[];
}

export interface LandmarkReliability {
  risk_over_50: number | null;
  risk_over_100: number | null;
  risk_level: RiskLevel;
  samples: number;
  support_count: number;
  support_source: string;
  support_status: string;
}

export interface GeometryModelFeatures {
  geometry_landmark_mean: number;
  geometry_landmark_median: number;
  geometry_landmark_p90: number;
  geometry_landmark_max: number;
  geometry_landmark_pairs_over_3: number;
  geometry_landmark_pairs_over_5: number;
}

export interface LandmarkGeometry {
  landmark: string;
  geometry_median_deviation: number;
  geometry_max_deviation: number;
  geometry_warning_pairs: number;
  geometry_warning: boolean;
  geometry_model_features?: GeometryModelFeatures;
}

export interface LandmarkRecord {
  index: number;
  name: string;
  x: number;
  y: number;
  peak: number;
  confidence_score: number;
  confidence: string;
  tier: string;
  reliability: LandmarkReliability;
  geometry: LandmarkGeometry | null;
  experimental_failure_score?: number;
  experimental_review_rank?: number;
}

export interface ImageIntegrity {
  valid: boolean;
  reason: string;
  format?: string;
  width?: number;
  height?: number;
}

export interface ImageTypeResult {
  predicted_class: string;
  confidence: number | null;
  scores: Record<string, number>;
  accepted_candidate: boolean;
  skipped_for_test?: boolean;
}

export interface ImageQualityMeasurements {
  width: number;
  height: number;
  total_pixels: number;
  brightness: number;
  contrast: number;
  blur_score: number;
}

export interface ImageQuality {
  measurements: ImageQualityMeasurements;
  flags: Record<string, string>;
  flagged_metrics: string[];
  flag_count: number;
  quality_screening_status: 'REVIEW_INDICATED' | 'WITHIN_REFERENCE_RANGE';
  reference: {
    source: string;
    boundaries: string;
    clinical_thresholds: boolean;
  };
  interpretation: string;
}

export interface ImageReliabilitySummary {
  review_priority: RiskLevel;
  max_landmark_risk_over_50: number | null;
  high_risk_landmarks: number;
  medium_risk_landmarks: number;
  unknown_landmarks: number;
  total_landmarks: number;
}

export interface GeometryScreening {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  warning_type?: string;
  warning_threshold?: number;
  warning_landmark_count: number | null;
  warning_landmarks: string[];
  reference_pairs?: number;
  reason?: string;
}

export interface PairResult {
  landmark_a: string;
  landmark_b: string;
  normalized_distance: number;
  reference_median: number;
  robust_deviation: number;
}

export interface ExperimentalScoreItem {
  landmark: string;
  experimental_failure_score: number;
  review_rank: number;
}

export interface ExperimentalLandmarkReview {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  model?: string;
  target?: string;
  scored_landmarks?: number;
  excluded_detector_landmarks?: string[];
  interpretation?: string;
  model_parameters?: Record<string, unknown>;
  reason?: string;
  scores: ExperimentalScoreItem[];
}

export interface AnalysisResultPayload {
  landmarks: LandmarkRecord[];
  original_width: number;
  original_height: number;
  degraded: boolean;
  stage0_status: Record<string, boolean>;
  stage0_details: Record<string, Record<string, unknown>>;
  image_reliability: ImageReliabilitySummary;
  image_quality: ImageQuality;
  image_integrity: ImageIntegrity;
  image_type: ImageTypeResult;
  geometry_screening: GeometryScreening;
  geometry_pair_results?: PairResult[];
  experimental_landmark_review: ExperimentalLandmarkReview;
}

export interface AnalysisStatusResponse {
  analysis_id: string;
  status: JobStatus;
  created_at: string;
  updated_at: string;
  filename: string;
  image_url?: string | null;
  stages: StageInfo[];
  error: string | null;
  rejection_reason: string | null;
  result: AnalysisResultPayload | null;
  disclaimer: string;
}

export type PageId =
  | 'landing'
  | 'overview'
  | 'analyze'
  | 'landmarks'
  | 'reliability'
  | 'geometry'
  | 'quality'
  | 'experimental'
  | 'methodology'
  | 'results'
  | 'about';
