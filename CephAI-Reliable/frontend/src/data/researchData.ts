/**
 * Verified project research data sourced strictly from docs/RESULTS_SUMMARY.md,
 * docs/RESEARCH_REPORT.md, and reliability/image_quality.py.
 * No invented metrics, references, or clinical claims.
 */

export const RESEARCH_DISCLAIMER =
  'Review-support tool only. Risk values are empirical validation frequencies, not clinical probabilities or diagnostic decisions.';

export const CANONICAL_25_LANDMARKS = [
  'S', 'N', 'Or', 'Po', 'ANS', 'PNS', 'A', 'B', 'Pog', 'Gn',
  'Me', 'Go', 'Ar', 'Co', 'U1_tip', 'U1_root', 'L1_tip', 'L1_root',
  'UL', 'LL', 'Pm', 'Ba', 'Pog_soft', 'Sn', 'Prn',
] as const;

export const EXCLUDED_EXPERIMENTAL_LANDMARKS = ['Pm', 'Ba'] as const;

export const QUALITY_REFERENCE_BOUNDS: Record<
  'brightness' | 'contrast' | 'blur_score' | 'total_pixels',
  { label: string; unit: string; low: number; high: number }
> = {
  brightness: { label: 'Brightness', unit: 'mean intensity (0–255)', low: 68.746, high: 147.291 },
  contrast: { label: 'Contrast', unit: 'std dev (0–255)', low: 32.297, high: 81.022 },
  blur_score: { label: 'Blur Score', unit: 'Laplacian variance', low: 28.025, high: 1195.704 },
  total_pixels: { label: 'Total Pixels', unit: 'pixels', low: 534905.6, high: 5976362.0 },
};

export const LOCKED_TEST_SCOPE = {
  dataset: 'Aariz project evaluation',
  trainImagesPostDedup: 683,
  originalTrainImages: 700,
  valImages: 150,
  testImages: 150,
  uniqueImages: 983,
  duplicateGroups: 17,
  crossSplitGroups: 6,
  evaluatedLandmarks: 23,
  testObservations: 3450,
  positiveObservations: 510,
  positiveRatePct: 14.78,
  targetDefinition: 'Localization error > 50 pixels',
  baselineConfidencePearsonR: -0.157,
};

export const LOCKED_TEST_COMPARISON = [
  { metric: 'ROC-AUC', baseline: 0.90107, geometryEnhanced: 0.98406, higherIsBetter: true },
  { metric: 'Average Precision', baseline: 0.67435, geometryEnhanced: 0.95141, higherIsBetter: true },
  { metric: 'Brier Score', baseline: 0.08065, geometryEnhanced: 0.02762, higherIsBetter: false },
];

export const PAIRED_BOOTSTRAP_DIFFS = [
  {
    metric: 'ROC-AUC',
    difference: '+0.08299',
    interval: '[+0.06192, +0.10779]',
    interpretation: 'Improved ranking / discrimination over baseline',
  },
  {
    metric: 'Average Precision',
    difference: '+0.27706',
    interval: '[+0.20787, +0.35871]',
    interpretation: 'Substantially higher precision-recall performance',
  },
  {
    metric: 'Brier Score',
    difference: '-0.05303',
    interval: '[-0.06294, -0.04450]',
    interpretation: 'Lower squared prediction error (does not establish calibration alone)',
  },
];

export const OOF_VALIDATION_COMPARISON = [
  { model: 'Baseline', rocAuc: 0.92420, averagePrecision: 0.68480, brierScore: 0.06792 },
  { model: 'Landmark geometry', rocAuc: 0.98651, averagePrecision: 0.94541, brierScore: 0.02379 },
  { model: 'Combined geometry', rocAuc: 0.98572, averagePrecision: 0.94716, brierScore: 0.02226 },
];

export const RF_MODEL_CONFIG = [
  { parameter: 'Estimator', value: 'RandomForestClassifier (scikit-learn Pipeline)' },
  { parameter: 'Trees (n_estimators)', value: '200' },
  { parameter: 'Minimum samples per leaf', value: '3' },
  { parameter: 'Maximum features', value: 'sqrt' },
  { parameter: 'Class weighting', value: 'balanced' },
  { parameter: 'Random state', value: '42' },
  { parameter: 'Input features', value: '12 (11 numeric + landmark identity)' },
  { parameter: 'Training source', value: 'Cell82 validation geometry dataset (150 images, 3,450 rows)' },
  { parameter: 'Evaluated landmarks', value: '23 (Pm and Ba excluded from experimental scoring only)' },
  { parameter: 'Output interpretation', value: 'Uncalibrated ranking signal; not a probability' },
];

export const DOCUMENTED_LIMITATIONS = [
  {
    title: 'Dataset scope',
    text: 'The reported evaluation is based on the available Aariz dataset and should not be assumed to represent all clinical populations or imaging environments.',
  },
  {
    title: 'External validation required',
    text: 'Independent external-dataset validation across institutions and imaging devices is still required before generalizing performance claims.',
  },
  {
    title: 'Annotation variability',
    text: 'Localization error depends on the Junior/Senior annotation protocol and reference calculations; these are not interchangeable with a prospective clinical standard.',
  },
  {
    title: 'Uncalibrated experimental score',
    text: 'The Cell98 Random Forest score is an uncalibrated relative ranking signal and must not be interpreted as a clinical probability of error.',
  },
  {
    title: 'Geometry assumptions',
    text: 'Geometry deviations can reflect true anatomical variation, annotation variability, or detector error — they are screening indicators, not definitive proof of failure.',
  },
  {
    title: 'Image-quality coverage',
    text: 'Brightness, contrast, blur score, and resolution do not capture every source of radiograph degradation (e.g., artifacts, positioning, patient motion).',
  },
  {
    title: 'Clinical utility not established',
    text: 'No prospective clinical workflow study or clinical impact study is claimed. The system must not be used for autonomous clinical decisions.',
  },
  {
    title: 'Software environment sensitivity',
    text: 'Pinned dependencies reproduce the recorded environment, but identical behavior across every OS, GPU, and package index is not guaranteed.',
  },
  {
    title: 'Licensing separation',
    text: 'CephTrace source code, CC BY-NC-SA 4.0 model weights, and research datasets carry separate licensing terms that must be reviewed independently.',
  },
];

export const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Input Radiograph',
    detail: 'PNG or JPEG lateral cephalometric radiograph uploaded locally for ephemeral in-memory processing.',
  },
  {
    step: '02',
    title: 'Image Integrity Validation',
    detail: 'Checks non-empty bytes, ≤ 50 MB size, supported format, ≥ 64×64 dimensions, ≤ 100 MP, and full Pillow decode.',
  },
  {
    step: '03',
    title: 'BiomedCLIP Verification',
    detail: 'Zero-shot classification across 5 image classes; accepts lateral cephalogram candidates before running the detector.',
  },
  {
    step: '04',
    title: 'CephTrace v4 Detection',
    detail: 'Pretrained Stage 0 anatomical zone priors + Stage 1 HRNet-W32 with DARK sub-pixel decode producing 25 canonical landmarks.',
  },
  {
    step: '05',
    title: 'Image Quality Assessment',
    detail: 'Brightness, contrast, Laplacian blur variance, and resolution compared to Aariz validation (n=150) 5th–95th percentile bounds.',
  },
  {
    step: '06',
    title: 'Geometry Consistency Analysis',
    detail: 'Diagonal-normalized pairwise distances across 253 reference pairs; flags median robust deviation ≥ 3.0.',
  },
  {
    step: '07',
    title: 'Reliability & Cell98 Review',
    detail: 'Empirical validation risk bins (HIGH/MEDIUM/LOW) plus separate uncalibrated Cell98 Random Forest failure-ranking score (23 landmarks).',
  },
  {
    step: '08',
    title: 'Human Review Support',
    detail: 'Interactive coordinate overlays, risk charts, warnings, and CSV/JSON exports to assist qualified manual inspection.',
  },
];
