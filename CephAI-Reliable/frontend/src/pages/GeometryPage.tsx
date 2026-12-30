import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { EmptyAnalysisState } from '../components/EmptyAnalysisState';
import type { AnalysisStatusResponse, PageId } from '../types/api';

interface Props {
  analysis: AnalysisStatusResponse | null;
  onNavigate: (page: PageId) => void;
}

export function GeometryPage({ analysis, onNavigate }: Props) {
  const res = analysis?.status === 'completed' ? analysis.result : null;
  if (!res) {
    return (
      <EmptyAnalysisState
        title="No geometry screening data loaded"
        description="Run the analysis pipeline on a lateral cephalogram to inspect robust pairwise deviations across the 253 reference pairs."
        onNavigate={onNavigate}
      />
    );
  }

  const geo = res.geometry_screening;
  const rows = res.landmarks
    .filter((lm) => lm.geometry !== null)
    .map((lm) => ({
      landmark: lm.name,
      median: Number((lm.geometry?.geometry_median_deviation ?? 0).toFixed(3)),
      max: Number((lm.geometry?.geometry_max_deviation ?? 0).toFixed(3)),
      warningPairs: lm.geometry?.geometry_warning_pairs ?? 0,
      warning: Boolean(lm.geometry?.geometry_warning),
    }))
    .sort((a, b) => b.median - a.median);

  const topPairs = (res.geometry_pair_results ?? []).slice(0, 15);
  const threshold = geo.warning_threshold ?? 3.0;

  return (
    <div className="space-y-6">
      <div>
        <div className="section-kicker">Geometry Consistency Analysis</div>
        <h1 className="page-title mt-1">Anatomical Pairwise Deviation Screening</h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Compares diagonal-normalized Euclidean landmark distances against a training-derived reference of 253 pairs. Warning threshold: median robust deviation ≥ {threshold.toFixed(1)}. Screening indicator only — not a clinical threshold.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Screening Status</div>
          <div className="mt-2 flex items-center gap-2 text-base font-bold text-navy-900">
            {geo.status === 'AVAILABLE' ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-teal-600" />
                AVAILABLE
              </>
            ) : (
              <>
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                UNAVAILABLE
              </>
            )}
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Flagged Landmarks</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
            {geo.warning_landmark_count ?? 'N/A'} / 23
          </div>
          <div className="text-[11px] text-slate-400">Median deviation ≥ {threshold.toFixed(1)}</div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Reference Pairs</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
            {geo.reference_pairs ?? 0}
          </div>
          <div className="text-[11px] text-slate-400">Pm &amp; Ba excluded from geometry</div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Highest Median Dev.</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
            {rows[0] ? rows[0].median.toFixed(3) : 'N/A'}
          </div>
          <div className="text-[11px] text-slate-400">
            {rows[0] ? `Landmark: ${rows[0].landmark}` : ''}
          </div>
        </div>
      </div>

      {/* Deviation Bar Chart */}
      {rows.length > 0 && (
        <div className="card p-6">
          <h2 className="text-base font-bold text-navy-900">Median Robust Deviation by Landmark (23)</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Dashed line marks the screening threshold ({threshold.toFixed(1)}). Amber bars indicate flagged landmarks.
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 10, right: 16, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="landmark"
                  angle={-35}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 10.5, fill: '#334155' }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#cbd5e1', fontSize: 12 }} />
                <ReferenceLine
                  y={threshold}
                  stroke="#d97706"
                  strokeDasharray="4 4"
                  label={{ value: `Threshold ${threshold.toFixed(1)}`, position: 'right', fill: '#b45309', fontSize: 11 }}
                />
                <Bar dataKey="median" name="Median Deviation" radius={[6, 6, 0, 0]}>
                  {rows.map((r) => (
                    <Cell key={r.landmark} fill={r.warning ? '#d97706' : '#0f766e'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Two side-by-side tables */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">Landmark Geometry Summary</h2>
          </div>
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Landmark</th>
                  <th className="px-4 py-2.5">Median Dev.</th>
                  <th className="px-4 py-2.5">Max Dev.</th>
                  <th className="px-4 py-2.5">Warn Pairs</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.landmark} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono font-bold text-navy-900">{r.landmark}</td>
                    <td className="px-4 py-2 font-mono tabular-nums">{r.median.toFixed(3)}</td>
                    <td className="px-4 py-2 font-mono tabular-nums">{r.max.toFixed(3)}</td>
                    <td className="px-4 py-2 font-mono tabular-nums">{r.warningPairs}</td>
                    <td className="px-4 py-2">
                      <span
                        className={`badge-pill ${
                          r.warning
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-teal-50 text-teal-700 border border-teal-200'
                        }`}
                      >
                        {r.warning ? 'FLAGGED' : 'NORMAL'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">Top 15 Deviating Landmark Pairs</h2>
          </div>
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Pair</th>
                  <th className="px-4 py-2.5">Observed</th>
                  <th className="px-4 py-2.5">Ref. Median</th>
                  <th className="px-4 py-2.5">Robust Dev.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topPairs.map((pair) => (
                  <tr key={`${pair.landmark_a}-${pair.landmark_b}`} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono font-semibold text-navy-900">
                      {pair.landmark_a} – {pair.landmark_b}
                    </td>
                    <td className="px-4 py-2 font-mono tabular-nums">
                      {pair.normalized_distance.toFixed(4)}
                    </td>
                    <td className="px-4 py-2 font-mono tabular-nums">
                      {pair.reference_median.toFixed(4)}
                    </td>
                    <td
                      className={`px-4 py-2 font-mono font-bold tabular-nums ${
                        pair.robust_deviation >= threshold ? 'text-amber-700' : 'text-navy-800'
                      }`}
                    >
                      {pair.robust_deviation.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
