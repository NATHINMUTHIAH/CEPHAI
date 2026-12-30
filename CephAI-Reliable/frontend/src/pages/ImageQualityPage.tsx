import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { QualityFlagBadge } from '../components/Badges';
import { EmptyAnalysisState } from '../components/EmptyAnalysisState';
import { QUALITY_REFERENCE_BOUNDS } from '../data/researchData';
import type { AnalysisStatusResponse, PageId } from '../types/api';

interface Props {
  analysis: AnalysisStatusResponse | null;
  onNavigate: (page: PageId) => void;
}

function RangeGauge({
  value,
  low,
  high,
}: {
  value: number;
  low: number;
  high: number;
}) {
  const span = high - low;
  const minDomain = Math.max(0, low - span * 0.45);
  const maxDomain = high + span * 0.45;
  const total = Math.max(1e-6, maxDomain - minDomain);
  const lowPct = ((low - minDomain) / total) * 100;
  const highPct = ((high - minDomain) / total) * 100;
  const valPct = Math.min(100, Math.max(0, ((value - minDomain) / total) * 100));
  const inRange = value >= low && value <= high;

  return (
    <div className="mt-3">
      <div className="relative h-2.5 w-full rounded-full bg-slate-100">
        <div
          className="absolute top-0 bottom-0 rounded-full bg-teal-200/80"
          style={{ left: `${lowPct}%`, width: `${Math.max(2, highPct - lowPct)}%` }}
        />
        <div
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full border-2 border-white shadow ${
            inRange ? 'bg-teal-600' : 'bg-amber-500'
          }`}
          style={{ left: `${valPct}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
        <span>p5: {low.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
        <span>p95: {high.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
      </div>
    </div>
  );
}

export function ImageQualityPage({ analysis, onNavigate }: Props) {
  const res = analysis?.status === 'completed' ? analysis.result : null;
  if (!res) {
    return (
      <EmptyAnalysisState
        title="No image quality report loaded"
        description="Upload and analyze a lateral cephalogram to compare its brightness, contrast, blur score, and resolution against the Aariz validation reference ranges."
        onNavigate={onNavigate}
      />
    );
  }

  const q = res.image_quality;
  const m = q.measurements;
  const reviewNeeded = q.quality_screening_status === 'REVIEW_INDICATED';

  const metrics: Array<{
    key: 'brightness' | 'contrast' | 'blur_score' | 'total_pixels';
    value: number;
    formatted: string;
  }> = [
    { key: 'brightness', value: m.brightness, formatted: m.brightness.toFixed(2) },
    { key: 'contrast', value: m.contrast, formatted: m.contrast.toFixed(2) },
    { key: 'blur_score', value: m.blur_score, formatted: m.blur_score.toFixed(2) },
    { key: 'total_pixels', value: m.total_pixels, formatted: m.total_pixels.toLocaleString() },
  ];

  return (
    <div className="space-y-6">
      <div>
        <div className="section-kicker">Image Quality Analysis</div>
        <h1 className="page-title mt-1">Radiograph Quality Screening</h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Reference boundaries are based on the {q.reference.source} ({q.reference.boundaries}). They are dataset-relative screening boundaries, not clinical thresholds or guarantees of accuracy.
        </p>
      </div>

      {/* Overall Screening Banner */}
      <div
        className={`card p-5 flex items-start gap-3.5 border ${
          reviewNeeded ? 'border-amber-200 bg-amber-50/70' : 'border-teal-200 bg-teal-50/70'
        }`}
      >
        {reviewNeeded ? (
          <AlertTriangle className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="h-6 w-6 text-teal-600 shrink-0 mt-0.5" />
        )}
        <div>
          <div className="text-sm font-bold text-navy-900">
            Screening Status: {q.quality_screening_status.replace(/_/g, ' ')}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">{q.interpretation}</p>
        </div>
      </div>

      {/* Metric Range Gauge Cards */}
      <div className="grid gap-5 md:grid-cols-2">
        {metrics.map((item) => {
          const ref = QUALITY_REFERENCE_BOUNDS[item.key];
          const flag = q.flags[item.key] ?? 'UNKNOWN';
          return (
            <div key={item.key} className="card p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-slate-500">{ref.label}</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-navy-900 tabular-nums">
                    {item.formatted}
                  </div>
                  <div className="text-[11px] text-slate-400">{ref.unit}</div>
                </div>
                <QualityFlagBadge flag={flag} />
              </div>
              <RangeGauge value={item.value} low={ref.low} high={ref.high} />
            </div>
          );
        })}
      </div>

      {/* Details Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-navy-900">Measured Image Metadata &amp; Screening Flags</h2>
          <span className="font-mono text-xs text-slate-500">
            {m.width} × {m.height} px
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Metric</th>
                <th className="px-4 py-2.5">Measured</th>
                <th className="px-4 py-2.5">Reference Low (p5)</th>
                <th className="px-4 py-2.5">Reference High (p95)</th>
                <th className="px-4 py-2.5">Flag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.map((item) => {
                const ref = QUALITY_REFERENCE_BOUNDS[item.key];
                return (
                  <tr key={item.key} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-navy-900">{ref.label}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{item.formatted}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">{ref.low}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">{ref.high}</td>
                    <td className="px-4 py-2.5">
                      <QualityFlagBadge flag={q.flags[item.key] ?? 'UNKNOWN'} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
