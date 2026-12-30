import { AlertCircle, BookOpen, ShieldCheck } from 'lucide-react';
import {
  DOCUMENTED_LIMITATIONS,
  LOCKED_TEST_SCOPE,
  RESEARCH_DISCLAIMER,
} from '../data/researchData';

export function AboutPage() {
  return (
    <div className="space-y-8">
      <div>
        <div className="section-kicker">About, Limitations &amp; References</div>
        <h1 className="page-title mt-1">Research Context &amp; Responsible Scope</h1>
        <p className="mt-2 max-w-3xl text-sm sm:text-base text-slate-600 leading-relaxed">
          Documentation of problem statement, dataset split hygiene, documented limitations, ethical boundaries, and artifact provenance — with zero invented citations or clinical claims.
        </p>
      </div>

      {/* Problem / Motivation / Proposed Solution */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card p-6">
          <h2 className="text-base font-bold text-navy-900">Problem Statement</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Automated lateral cephalometric landmark detection can exhibit large localization errors due to image quality, overlapping anatomy, and ambiguous landmarks — even when raw detector confidence appears high.
          </p>
        </div>
        <div className="card p-6">
          <h2 className="text-base font-bold text-navy-900">Identified Research Gap</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Relying solely on a detector's raw confidence peak does not adequately rank large errors (recorded baseline Pearson r ≈ {LOCKED_TEST_SCOPE.baselineConfidencePearsonR}). Review workflows benefit from complementary quality and geometric signals.
          </p>
        </div>
        <div className="card p-6">
          <h2 className="text-base font-bold text-navy-900">Proposed Solution</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Keep the pretrained CephTrace v4 detector frozen and add image-quality screening, empirical validation risk bins, 253-pair geometric consistency deviations, and an experimental Cell98 ranking model for human review support.
          </p>
        </div>
      </div>

      {/* Dataset Design */}
      <div className="card p-6">
        <h2 className="text-base font-bold text-navy-900">Dataset &amp; Evaluation Methodology</h2>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          Recorded Aariz dataset preparation included duplicate auditing ({LOCKED_TEST_SCOPE.uniqueImages} unique images, {LOCKED_TEST_SCOPE.duplicateGroups} duplicate groups, {LOCKED_TEST_SCOPE.crossSplitGroups} cross-split groups). The locked test set contains 150 Junior and 150 Senior annotation JSON files with no parsing failures reported.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 text-center">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
            <div className="text-xs text-slate-500">Training Split</div>
            <div className="mt-1 font-mono text-2xl font-bold text-navy-900">
              {LOCKED_TEST_SCOPE.trainImagesPostDedup}
            </div>
            <div className="text-[11px] text-slate-400">
              from {LOCKED_TEST_SCOPE.originalTrainImages} after dedup
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
            <div className="text-xs text-slate-500">Validation Split</div>
            <div className="mt-1 font-mono text-2xl font-bold text-navy-900">
              {LOCKED_TEST_SCOPE.valImages}
            </div>
            <div className="text-[11px] text-slate-400">reference bounds &amp; risk bins</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
            <div className="text-xs text-slate-500">Locked Test Split</div>
            <div className="mt-1 font-mono text-2xl font-bold text-navy-900">
              {LOCKED_TEST_SCOPE.testImages}
            </div>
            <div className="text-[11px] text-slate-400">held-out evaluation only</div>
          </div>
        </div>
      </div>

      {/* 9 Documented Limitations */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <AlertCircle className="h-5 w-5 text-amber-600" />
          <h2 className="text-base font-bold text-navy-900">Documented Limitations</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {DOCUMENTED_LIMITATIONS.map((item, idx) => (
            <div key={item.title} className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
              <div className="font-mono text-[11px] font-bold text-slate-400">
                {String(idx + 1).padStart(2, '0')}
              </div>
              <div className="mt-1 text-sm font-bold text-navy-900">{item.title}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Ethics & Intended Use */}
      <div className="card p-6 border-navy-200 bg-navy-50/60">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-6 w-6 text-navy-800 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-navy-900">Ethical &amp; Intended-Use Statement</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {RESEARCH_DISCLAIMER} This software is not a medical device, diagnostic decision system, or substitute for qualified clinical assessment. Predictions and warnings may be incorrect, incomplete, or unavailable. A qualified reviewer must independently inspect the source radiograph and all outputs.
            </p>
          </div>
        </div>
      </div>

      {/* References & Artifacts */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-3">
          <BookOpen className="h-5 w-5 text-teal-600" />
          <h2 className="text-base font-bold text-navy-900">References, Artifacts &amp; Licensing</h2>
        </div>
        <ul className="space-y-2 text-sm text-slate-600 list-disc list-inside">
          <li>CephTrace v4 source repository and its retained README and license notices (<code className="font-mono text-xs">cephtrace-research/</code>; model weights identified as CC BY-NC-SA 4.0 in its README).</li>
          <li>Project training-derived geometry reference CSV (253 landmark pairs).</li>
          <li>Project empirical risk model JSON (<code className="font-mono text-xs">reliability/risk_model.json</code>).</li>
          <li>Frozen experimental Cell98 Random Forest pipeline and SHA-256 metadata.</li>
          <li>Project automated regression test suite (<code className="font-mono text-xs">tests/test_reliability_regression.py</code>).</li>
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          Note: Complete formal bibliographic citations required by your institution prior to academic submission. No unverified external citations have been invented here.
        </p>
      </div>
    </div>
  );
}
