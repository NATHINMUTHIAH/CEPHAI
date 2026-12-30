import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  FileCheck2,
  Layers,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  LOCKED_TEST_COMPARISON,
  LOCKED_TEST_SCOPE,
  PIPELINE_STEPS,
  RESEARCH_DISCLAIMER,
} from '../data/researchData';
import type { PageId } from '../types/api';

interface Props {
  onNavigate: (page: PageId) => void;
}

export function LandingPage({ onNavigate }: Props) {
  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'radial-gradient(#cbd5e1 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-teal-100/50 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-72 w-72 rounded-full bg-navy-100/50 blur-3xl" />

        <div className="relative mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24 grid gap-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50/80 px-3.5 py-1 text-xs font-semibold text-teal-800">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
              Research &amp; Review-Support Prototype · CephTrace v4
            </span>

            <h1 className="mt-6 text-4xl sm:text-5xl font-bold tracking-tight text-navy-900 leading-[1.12]">
              Intelligent Reliability Assessment for Cephalometric Landmark Detection
            </h1>

            <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600 max-w-2xl">
              An AI-assisted research framework combining landmark detection, image quality assessment and anatomical geometric consistency to identify potentially unreliable predictions.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('analyze')}
                className="btn-primary px-6 py-3 text-sm"
              >
                Start Analysis
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('methodology')}
                className="btn-secondary px-6 py-3 text-sm"
              >
                Explore Methodology
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" />
                25 Canonical Landmarks
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" />
                253 Reference Geometry Pairs
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" />
                Local Ephemeral Processing
              </span>
            </div>
          </div>

          {/* Schematic Pipeline Card */}
          <div className="lg:col-span-5">
            <div className="card p-6 sm:p-7 border-slate-200 bg-white/95 shadow-elevated">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                    Evaluation Snapshot
                  </div>
                  <div className="text-base font-bold text-navy-900 mt-0.5">
                    Locked Test Performance (Aariz)
                  </div>
                </div>
                <span className="rounded-lg bg-navy-50 px-2.5 py-1 font-mono text-xs font-semibold text-navy-800">
                  n = {LOCKED_TEST_SCOPE.testImages}
                </span>
              </div>

              <div className="mt-5 space-y-4">
                {LOCKED_TEST_COMPARISON.map((row) => (
                  <div key={row.metric} className="rounded-xl bg-slate-50/80 border border-slate-100 p-3.5">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                      <span>{row.metric}</span>
                      <span className="text-[11px] text-slate-400">
                        {row.higherIsBetter ? 'higher is better' : 'lower is better'}
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-4">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">
                          Baseline
                        </div>
                        <div className="font-mono text-lg font-semibold text-slate-500 tabular-nums">
                          {row.baseline.toFixed(5)}
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-300 shrink-0" />
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wider text-teal-700 font-semibold">
                          Geometry-Enhanced
                        </div>
                        <div className="font-mono text-xl font-bold text-navy-900 tabular-nums">
                          {row.geometryEnhanced.toFixed(5)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between text-[11px] text-slate-500">
                <span>{LOCKED_TEST_SCOPE.testObservations.toLocaleString()} landmark observations</span>
                <button
                  type="button"
                  onClick={() => onNavigate('results')}
                  className="font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
                >
                  Full results
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="section-kicker">Core Capabilities</div>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
            Multi-signal reliability assessment around a frozen detector
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
            Detector confidence alone showed only a weak correlation with localization error (Pearson r ≈ {LOCKED_TEST_SCOPE.baselineConfidencePearsonR}). CephAI-Reliable layers independent review signals without retraining CephTrace v4.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: FileCheck2,
              title: 'Integrity & BiomedCLIP Gate',
              desc: 'Validates file format, resolution, and integrity, then verifies the upload is a lateral cephalogram candidate via BiomedCLIP before running detection.',
              page: 'analyze' as PageId,
            },
            {
              icon: Crosshair,
              title: 'CephTrace v4 Landmark Detection',
              desc: 'Executes the pretrained Stage 0 + Stage 1 ONNX pipeline with DARK sub-pixel decode, retaining all 25 canonical anatomical landmarks in pixel space.',
              page: 'landmarks' as PageId,
            },
            {
              icon: Sparkles,
              title: 'Image Quality Screening',
              desc: 'Measures brightness, contrast, Laplacian blur variance, and resolution against Aariz validation (n=150) 5th–95th percentile reference bounds.',
              page: 'quality' as PageId,
            },
            {
              icon: Layers,
              title: 'Anatomical Geometry Engine',
              desc: 'Computes diagonal-normalized robust deviations across 253 training-derived landmark pairs and flags spatial anomalies (median ≥ 3.0).',
              page: 'geometry' as PageId,
            },
            {
              icon: ShieldAlert,
              title: 'Empirical Risk Assessment',
              desc: 'Maps detector confidence per landmark to validation-derived HIGH, MEDIUM, and LOW risk bins with explicit evidence support counts.',
              page: 'reliability' as PageId,
            },
            {
              icon: Activity,
              title: 'Experimental Cell98 Ranking',
              desc: 'Runs a SHA-256 verified Random Forest pipeline producing uncalibrated relative review-ranking scores across 23 evaluated landmarks.',
              page: 'experimental' as PageId,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => onNavigate(item.page)}
                className="card-hover p-6 text-left flex flex-col justify-between group"
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-700 group-hover:bg-teal-50 group-hover:text-teal-700 transition-colors">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-navy-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                  Open view
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Workflow Section */}
      <section className="border-y border-slate-200/80 bg-white">
        <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="section-kicker">End-to-End Pipeline</div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
                From input radiograph to human review support
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('methodology')}
              className="btn-secondary self-start sm:self-auto"
            >
              View Architecture
            </button>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STEPS.map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5"
              >
                <div className="font-mono text-xs font-bold text-teal-700">{s.step}</div>
                <h3 className="mt-2 text-sm font-bold text-navy-900">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Research Objective & Disclaimer */}
      <section className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="card bg-navy-900 border-navy-800 text-white p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-300">
              Research Objective &amp; Intended Use
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">
              Built to support qualified human review — never autonomous diagnosis
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-navy-100/90">
              {RESEARCH_DISCLAIMER} All uploaded radiographs are processed locally in ephemeral memory with automatic cleanup.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('analyze')}
              className="btn-teal px-6 py-3"
            >
              Launch Workspace
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15 transition-colors"
            >
              Read Limitations
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
