import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { RiskBadge, SupportBadge, riskColorHex } from '../components/Badges';
import { EmptyAnalysisState } from '../components/EmptyAnalysisState';
import { RESEARCH_DISCLAIMER } from '../data/researchData';
import type { AnalysisStatusResponse, PageId } from '../types/api';

interface Props {
  analysis: AnalysisStatusResponse | null;
  onNavigate: (page: PageId) => void;
}

export function ReliabilityPage({ analysis, onNavigate }: Props) {
  const res = analysis?.status === 'completed' ? analysis.result : null;
  if (!res) {
    return (
      <EmptyAnalysisState
        title="No reliability assessment available"
        description="Run the analysis pipeline on a lateral cephalogram to inspect empirical risk bins, confidence vs. risk plots, and evidence support counts."
        onNavigate={onNavigate}
      />
    );
  }

  const landmarks = res.landmarks;
  const summary = res.image_reliability;

  const lowCount = landmarks.filter((l) => l.reliability.risk_level === 'LOW').length;
  const distributionData = [
    { level: 'HIGH (≥40%)', count: summary.high_risk_landmarks, color: '#dc2626' },
    { level: 'MEDIUM (20–40%)', count: summary.medium_risk_landmarks, color: '#d97706' },
    { level: 'LOW (<20%)', count: lowCount, color: '#0d9488' },
    { level: 'UNKNOWN', count: summary.unknown_landmarks, color: '#64748b' },
  ];

  const scatterData = landmarks
    .filter((l) => l.reliability.risk_over_50 !== null)
    .map((l) => ({
      name: l.name,
      confidence: Number((l.confidence_score * 100).toFixed(1)),
      risk: Number(((l.reliability.risk_over_50 ?? 0) * 100).toFixed(1)),
      level: l.reliability.risk_level,
      samples: l.reliability.support_count,
    }));

  return (
    <div className="space-y-6">
      <div>
        <div className="section-kicker">Reliability Assessment Dashboard</div>
        <h1 className="page-title mt-1">Empirical Landmark Risk Profile</h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          {RESEARCH_DISCLAIMER}
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Review Priority</div>
          <div className="mt-2">
            <RiskBadge level={summary.review_priority} />
          </div>
          <div className="mt-1.5 text-[11px] text-slate-400">Highest landmark tier</div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">High-Risk Landmarks</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-red-600 tabular-nums">
            {summary.high_risk_landmarks}
          </div>
          <div className="text-[11px] text-slate-400">Empirical risk ≥ 40%</div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Medium-Risk Landmarks</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-600 tabular-nums">
            {summary.medium_risk_landmarks}
          </div>
          <div className="text-[11px] text-slate-400">Empirical risk 20–40%</div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Low-Risk Landmarks</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-teal-600 tabular-nums">
            {lowCount}
          </div>
          <div className="text-[11px] text-slate-400">Empirical risk &lt; 20%</div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Max Risk &gt;50 px</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
            {summary.max_landmark_risk_over_50 === null
              ? 'N/A'
              : `${(summary.max_landmark_risk_over_50 * 100).toFixed(1)}%`}
          </div>
          <div className="text-[11px] text-slate-400">Uncalibrated: {summary.unknown_landmarks}</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-base font-bold text-navy-900">Landmark Risk Distribution</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Counts across all {summary.total_landmarks} detected landmarks by empirical validation tier.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionData} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="level" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, borderColor: '#cbd5e1', fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {distributionData.map((entry) => (
                    <Cell key={entry.level} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-bold text-navy-900">Confidence vs. Empirical Risk (&gt;50 px)</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Each point represents one calibrated landmark (23 total; bubble size indicates support count).
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, left: -8, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="confidence"
                  name="Confidence"
                  unit="%"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <YAxis
                  type="number"
                  dataKey="risk"
                  name="Empirical Risk >50px"
                  unit="%"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <ZAxis type="number" dataKey="samples" range={[50, 220]} name="Support Samples" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs">
                        <div className="font-mono font-bold text-navy-900">{d.name}</div>
                        <div className="mt-1 text-slate-600">Confidence: {d.confidence}%</div>
                        <div className="text-slate-600">Risk &gt;50 px: {d.risk}%</div>
                        <div className="text-slate-500">Support: {d.samples} obs</div>
                      </div>
                    );
                  }}
                />
                <Scatter data={scatterData}>
                  {scatterData.map((item) => (
                    <Cell key={item.name} fill={riskColorHex(item.level)} fillOpacity={0.85} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Reliability Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-navy-900">Per-Landmark Empirical Reliability &amp; Support</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Confidence-bin estimates use the bin sample count; fallback estimates use all validation observations for that landmark.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Landmark</th>
                <th className="px-4 py-2.5">Confidence</th>
                <th className="px-4 py-2.5">Risk &gt;50 px</th>
                <th className="px-4 py-2.5">Risk &gt;100 px</th>
                <th className="px-4 py-2.5">Risk Level</th>
                <th className="px-4 py-2.5">Support Count</th>
                <th className="px-4 py-2.5">Source</th>
                <th className="px-4 py-2.5">Support Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {landmarks.map((lm) => (
                <tr key={lm.name} className="hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono font-bold text-navy-900">{lm.name}</td>
                  <td className="px-4 py-2 font-mono tabular-nums">{lm.confidence_score.toFixed(4)}</td>
                  <td className="px-4 py-2 font-mono tabular-nums">
                    {lm.reliability.risk_over_50 === null
                      ? 'Unknown'
                      : `${(lm.reliability.risk_over_50 * 100).toFixed(1)}%`}
                  </td>
                  <td className="px-4 py-2 font-mono tabular-nums">
                    {lm.reliability.risk_over_100 === null
                      ? 'Unknown'
                      : `${(lm.reliability.risk_over_100 * 100).toFixed(1)}%`}
                  </td>
                  <td className="px-4 py-2">
                    <RiskBadge level={lm.reliability.risk_level} />
                  </td>
                  <td className="px-4 py-2 font-mono tabular-nums">{lm.reliability.support_count}</td>
                  <td className="px-4 py-2 text-slate-600">
                    {lm.reliability.support_source.replace(/_/g, ' ')}
                  </td>
                  <td className="px-4 py-2">
                    <SupportBadge status={lm.reliability.support_status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
