import { ArrowDown, ArrowRight } from 'lucide-react';
import { PIPELINE_STEPS, RF_MODEL_CONFIG } from '../data/researchData';

export function MethodologyPage() {
  return (
    <div className="space-y-8">
      <div>
        <div className="section-kicker">Methodology &amp; Architecture</div>
        <h1 className="page-title mt-1">Quality-Aware Reliability Workflow</h1>
        <p className="mt-2 max-w-3xl text-sm sm:text-base text-slate-600 leading-relaxed">
          CephAI-Reliable wraps the pretrained CephTrace v4 detector in a multi-stage verification and reliability-assessment pipeline without modifying or retraining the underlying detector weights.
        </p>
      </div>

      {/* Linear Visual Workflow Diagram */}
      <div className="card p-6 sm:p-8">
        <h2 className="text-base font-bold text-navy-900 mb-5">Inference &amp; Review Pipeline</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STEPS.map((s, idx) => (
            <div key={s.step} className="relative flex flex-col">
              <div className="h-full rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-teal-700">STAGE {s.step}</span>
                  {idx < PIPELINE_STEPS.length - 1 && (
                    <ArrowRight className="hidden lg:block h-3.5 w-3.5 text-slate-300" />
                  )}
                </div>
                <div className="mt-2 text-sm font-bold text-navy-900">{s.title}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.detail}</p>
              </div>
              {idx < PIPELINE_STEPS.length - 1 && (
                <div className="flex justify-center py-1 md:hidden">
                  <ArrowDown className="h-4 w-4 text-slate-300" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* System Architecture Diagram */}
      <div className="card p-6 sm:p-8">
        <h2 className="text-base font-bold text-navy-900 mb-4">Web Application Architecture</h2>
        <div className="grid gap-4 lg:grid-cols-3 items-stretch">
          <div className="rounded-2xl border border-navy-200 bg-navy-50/50 p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-navy-700">
              Frontend (Port 5173)
            </div>
            <div className="mt-2 text-sm font-bold text-navy-900">React + TypeScript + Vite</div>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
              <li>• Tailwind CSS medical-research UI</li>
              <li>• Native-space SVG landmark overlay</li>
              <li>• Recharts risk &amp; geometry visualizations</li>
              <li>• Real-time polling of backend job stages</li>
              <li>• Client-side CSV &amp; JSON downloads</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-teal-800">
              REST API Adapter (Port 8000)
            </div>
            <div className="mt-2 text-sm font-bold text-navy-900">Python FastAPI Backend</div>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
              <li>• Strict upload validation (PNG/JPEG, ≤50 MB)</li>
              <li>• Ephemeral in-memory store with TTL purge</li>
              <li>• Thread-safe cached model singletons</li>
              <li>• Structured error responses, no stack leaks</li>
              <li>• CORS restricted to localhost dev origins</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Frozen ML Core (Preserved v2)
            </div>
            <div className="mt-2 text-sm font-bold text-navy-900">Validated Research Modules</div>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
              <li>• CephTrace v4 (6 Stage 0 + 1 Stage 1 ONNX)</li>
              <li>• BiomedCLIP image-type validator</li>
              <li>• OpenCV image-quality metrics</li>
              <li>• GeometryEngine (253 reference pairs)</li>
              <li>• risk_model.json + Cell98 RF (SHA-256)</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Methodological Detail Cards */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="card p-6">
          <h3 className="text-base font-bold text-navy-900">Empirical Reliability Binning</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Detector confidence scores are clipped to <code className="font-mono">[0, 1]</code> and mapped per landmark into 5 validation bins (<code className="font-mono">0.0–0.2</code>, <code className="font-mono">0.2–0.4</code>, <code className="font-mono">0.4–0.6</code>, <code className="font-mono">0.6–0.8</code>, <code className="font-mono">0.8–1.0</code>). When a bin is empty, the landmark-level validation base rate is used as a fallback with explicit source labeling.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="badge-pill bg-red-50 text-red-700 border border-red-200">HIGH: ≥ 40%</span>
            <span className="badge-pill bg-amber-50 text-amber-700 border border-amber-200">MEDIUM: 20–40%</span>
            <span className="badge-pill bg-teal-50 text-teal-700 border border-teal-200">LOW: &lt; 20%</span>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-base font-bold text-navy-900">Pairwise Geometry Consistency</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            For each of the 253 pairs among the 23 evaluated landmarks, Euclidean distance is normalized by the image diagonal <code className="font-mono">hypot(W, H)</code>. Robust deviation is computed as <code className="font-mono">|d − median| / robust_scale</code>. Landmarks with median robust deviation ≥ 3.0 are flagged as geometric anomaly indicators.
          </p>
        </div>

        <div className="card p-6 md:col-span-2">
          <h3 className="text-base font-bold text-navy-900 mb-3">
            Experimental Cell98 Random Forest Configuration
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {RF_MODEL_CONFIG.map((item) => (
              <div key={item.parameter} className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-slate-500">{item.parameter}</div>
                <div className="mt-0.5 font-semibold text-navy-900">{item.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
