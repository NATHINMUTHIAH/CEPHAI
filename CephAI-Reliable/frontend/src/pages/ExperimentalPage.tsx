import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FlaskConical, Info } from 'lucide-react';
import { EmptyAnalysisState } from '../components/EmptyAnalysisState';
import { RF_MODEL_CONFIG } from '../data/researchData';
import type { AnalysisStatusResponse, PageId } from '../types/api';

interface Props {
  analysis: AnalysisStatusResponse | null;
  onNavigate: (page: PageId) => void;
}

export function ExperimentalPage({ analysis, onNavigate }: Props) {
  const res = analysis?.status === 'completed' ? analysis.result : null;
  if (!res) {
    return (
      <EmptyAnalysisState
        title="No experimental review scores loaded"
        description="Run an analysis first to inspect the Cell98 Random Forest relative failure-ranking scores for the 23 evaluated landmarks."
        onNavigate={onNavigate}
      />
    );
  }

  const exp = res.experimental_landmark_review;
  const chartData = (exp.scores ?? []).map((item) => ({
    landmark: item.landmark,
    score: Number(item.experimental_failure_score.toFixed(4)),
    rank: item.review_rank,
  }));

  return (
    <div className="space-y-6">
      <div>
        <div className="section-kicker">Experimental Research Candidate</div>
        <h1 className="page-title mt-1">Cell98 Landmark Failure-Ranking Model</h1>
      </div>

      {/* Prominent Experimental Notice */}
      <div className="rounded-2xl border border-navy-200 bg-navy-50/80 p-5 flex items-start gap-3.5">
        <FlaskConical className="h-6 w-6 text-navy-700 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-bold text-navy-900">
            Research-Only Uncalibrated Ranking Signal
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">
            These scores are relative ranking signals from the frozen Cell98 Random Forest pipeline (target: localization error &gt; 50 px). They are <strong>not calibrated probabilities</strong>, not diagnostic outputs, and are reported strictly separately from the empirical risk model.
            {exp.excluded_detector_landmarks?.length
              ? ` Excluded from experimental scoring only: ${exp.excluded_detector_landmarks.join(', ')}.`
              : ''}
          </p>
        </div>
      </div>

      {exp.status === 'AVAILABLE' ? (
        <>
          <div className="card p-6">
            <h2 className="text-base font-bold text-navy-900">
              Ranked Experimental Failure Scores (23 Evaluated Landmarks)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Higher uncalibrated score indicates higher relative priority for manual review.
            </p>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="landmark"
                    angle={-35}
                    textAnchor="end"
                    interval={0}
                    tick={{ fontSize: 10.5, fill: '#334155' }}
                  />
                  <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#cbd5e1', fontSize: 12 }} />
                  <Bar
                    dataKey="score"
                    name="Uncalibrated Ranking Score"
                    fill="#1b365d"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7 card overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-sm font-bold text-navy-900">Complete Ranking Table (Ranks 1–23)</h2>
              </div>
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Rank</th>
                      <th className="px-4 py-2.5">Landmark</th>
                      <th className="px-4 py-2.5">Uncalibrated Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {chartData.map((row) => (
                      <tr key={row.landmark} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-mono font-semibold text-slate-500">#{row.rank}</td>
                        <td className="px-4 py-2 font-mono font-bold text-navy-900">{row.landmark}</td>
                        <td className="px-4 py-2 font-mono tabular-nums">{row.score.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="xl:col-span-5 card p-5">
              <div className="flex items-center gap-2 mb-3">
                <Info className="h-4 w-4 text-teal-600" />
                <h2 className="text-sm font-bold text-navy-900">Model Configuration &amp; Provenance</h2>
              </div>
              <dl className="divide-y divide-slate-100 text-xs">
                {RF_MODEL_CONFIG.map((row) => (
                  <div key={row.parameter} className="py-2 flex flex-col gap-0.5">
                    <dt className="text-slate-500">{row.parameter}</dt>
                    <dd className="font-medium text-navy-900">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </>
      ) : (
        <div className="card p-6 text-sm text-amber-800 bg-amber-50 border-amber-200">
          Experimental landmark review unavailable: {exp.reason ?? 'Unknown error'}
        </div>
      )}
    </div>
  );
}
