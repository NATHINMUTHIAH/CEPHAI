import { ArrowRight, CheckCircle2, Layers, ShieldAlert, Target } from 'lucide-react';
import {
  CANONICAL_25_LANDMARKS,
  EXCLUDED_EXPERIMENTAL_LANDMARKS,
  LOCKED_TEST_SCOPE,
} from '../data/researchData';
import type { ModelsStatusResponse, PageId } from '../types/api';

interface Props {
  onNavigate: (page: PageId) => void;
  models: ModelsStatusResponse | null;
}

export function OverviewPage({ onNavigate, models }: Props) {
  return (
    <div className="space-y-8">
      <div>
        <div className="section-kicker">Research Project Overview</div>
        <h1 className="page-title mt-1">CephAI-Reliable Framework</h1>
        <p className="mt-2 max-w-3xl text-sm sm:text-base text-slate-600 leading-relaxed">
          A quality-aware reliability assessment framework built around the pretrained CephTrace v4 lateral cephalometric landmark detector, adding complementary screening signals to help reviewers prioritize potentially large localization errors.
        </p>
      </div>

      {/* Key Scope KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Canonical Detector Landmarks', value: '25', sub: 'Stage 0 + Stage 1 ONNX output' },
          { label: 'Experimental Evaluated Set', value: '23', sub: 'Excludes Pm & Ba from RF scoring only' },
          { label: 'Geometry Reference Pairs', value: '253', sub: 'Normalized by image diagonal' },
          { label: 'Locked Test Observations', value: LOCKED_TEST_SCOPE.testObservations.toLocaleString(), sub: `${LOCKED_TEST_SCOPE.testImages} Aariz test images` },
        ].map((k) => (
          <div key={k.label} className="card p-5">
            <div className="text-xs font-medium text-slate-500">{k.label}</div>
            <div className="mt-2 font-mono text-3xl font-bold text-navy-900 tabular-nums">{k.value}</div>
            <div className="mt-1 text-xs text-slate-500">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Core Distinction Cards */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
            <Target className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-navy-900">Why Reliability Matters</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            In the baseline audit, detector confidence alone had a weak negative Pearson correlation with localization error (≈ {LOCKED_TEST_SCOPE.baselineConfidencePearsonR}). A prediction can carry high confidence while still exceeding 50 px of error.
          </p>
        </div>

        <div className="card p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-navy-900">Distinct Signal Layers</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Detector confidence, empirical risk frequencies, image-quality flags, geometry warnings, and experimental Cell98 ranking scores are reported separately and never conflated into a clinical probability.
          </p>
        </div>

        <div className="card p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-navy-700">
            <Layers className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-navy-900">Frozen Detector Integrity</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            CephAI-Reliable preserves the pretrained CephTrace v4 weights, thresholds, risk model JSON, geometry reference CSV, and SHA-256 verified Cell98 Random Forest pipeline unchanged.
          </p>
        </div>
      </div>

      {/* Live Backend Model Status */}
      <div className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-navy-900">Live Backend Component Status</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Queried directly from <code className="font-mono">/api/models</code> — no filesystem paths exposed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analyze')}
            className="btn-teal py-2 px-4 text-xs"
          >
            Run Live Analysis
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {models ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {models.components.map((comp) => (
              <div
                key={comp.name}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-navy-900">{comp.name}</div>
                  <span
                    className={`badge-pill shrink-0 ${
                      comp.available
                        ? 'bg-teal-50 text-teal-700 border border-teal-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {comp.available ? 'READY' : 'UNAVAILABLE'}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                  <CheckCircle2 className={`h-3.5 w-3.5 ${comp.available ? 'text-teal-600' : 'text-red-500'}`} />
                  <span>
                    {typeof comp.details.output_landmarks === 'number'
                      ? `${comp.details.output_landmarks} canonical landmarks`
                      : typeof comp.details.reference_pairs === 'number'
                      ? `${comp.details.reference_pairs} pairs · threshold ≥ ${comp.details.warning_threshold}`
                      : typeof comp.details.landmark_keys === 'number'
                      ? `${comp.details.landmark_keys} calibrated landmark entries`
                      : typeof comp.details.scored_landmarks === 'number'
                      ? `${comp.details.scored_landmarks} landmarks · ${comp.details.feature_count} features`
                      : typeof comp.details.load_mode === 'string'
                      ? `Mode: ${comp.details.load_mode}`
                      : 'Strict verification active'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            Backend API is currently unreachable. Start the FastAPI server on port 8000 to view live component status.
          </div>
        )}
      </div>

      {/* Canonical 25 Landmark List */}
      <div className="card p-6">
        <h2 className="text-lg font-bold text-navy-900">Canonical Landmark Set (25)</h2>
        <p className="mt-1 text-xs text-slate-500">
          Amber badges (<code className="font-mono">Pm</code>, <code className="font-mono">Ba</code>) remain in the detector output and viewer, and are excluded only from the 23-landmark geometry &amp; experimental Cell98 scoring set.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {CANONICAL_25_LANDMARKS.map((name) => {
            const excluded = (EXCLUDED_EXPERIMENTAL_LANDMARKS as readonly string[]).includes(name);
            return (
              <span
                key={name}
                className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${
                  excluded
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-slate-50 text-navy-800'
                }`}
              >
                {name}
                {excluded ? ' *' : ''}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
