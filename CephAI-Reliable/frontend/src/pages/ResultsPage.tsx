import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  LOCKED_TEST_COMPARISON,
  LOCKED_TEST_SCOPE,
  OOF_VALIDATION_COMPARISON,
  PAIRED_BOOTSTRAP_DIFFS,
} from '../data/researchData';

export function ResultsPage() {
  const chartData = LOCKED_TEST_COMPARISON.map((r) => ({
    metric: r.metric,
    Baseline: r.baseline,
    'Geometry-Enhanced': r.geometryEnhanced,
  }));

  return (
    <div className="space-y-8">
      <div>
        <div className="section-kicker">Research Results &amp; Performance</div>
        <h1 className="page-title mt-1">Recorded Evaluation Metrics</h1>
        <p className="mt-2 max-w-3xl text-sm sm:text-base text-slate-600 leading-relaxed">
          All figures below are reproduced verbatim from the recorded project documentation (<code className="font-mono">docs/RESULTS_SUMMARY.md</code> and <code className="font-mono">docs/RESEARCH_REPORT.md</code>). Experimental scores are uncalibrated ranking signals, not clinical probabilities.
        </p>
      </div>

      {/* Scope Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Locked Test Images', value: String(LOCKED_TEST_SCOPE.testImages), sub: 'Held out from fitting & selection' },
          { label: 'Test Observations', value: LOCKED_TEST_SCOPE.testObservations.toLocaleString(), sub: '150 images × 23 evaluated landmarks' },
          { label: 'Positive Events (>50 px)', value: `${LOCKED_TEST_SCOPE.positiveObservations} (~${LOCKED_TEST_SCOPE.positiveRatePct}%)`, sub: 'Binary failure-ranking target' },
          { label: 'Baseline Conf. Pearson r', value: `≈ ${LOCKED_TEST_SCOPE.baselineConfidencePearsonR}`, sub: 'Weak correlation with localization error' },
        ].map((k) => (
          <div key={k.label} className="card p-5">
            <div className="text-xs font-medium text-slate-500">{k.label}</div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">{k.value}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Comparison Chart */}
      <div className="card p-6">
        <h2 className="text-base font-bold text-navy-900">
          Locked Test Comparison: Baseline vs. Geometry-Enhanced
        </h2>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Higher is better for ROC-AUC &amp; Average Precision; lower is better for Brier Score.
        </p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }} />
              <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#cbd5e1', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Baseline" fill="#94a3b8" radius={[8, 8, 0, 0]} maxBarSize={64} />
              <Bar dataKey="Geometry-Enhanced" fill="#0d9488" radius={[8, 8, 0, 0]} maxBarSize={64} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bootstrap Differences Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-navy-900">
            Paired Bootstrap Differences (Geometry-Enhanced minus Baseline)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Recorded 95% intervals do not cross zero across all three metrics.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Metric</th>
                <th className="px-4 py-2.5">Difference</th>
                <th className="px-4 py-2.5">95% Interval</th>
                <th className="px-4 py-2.5">Interpretation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PAIRED_BOOTSTRAP_DIFFS.map((row) => (
                <tr key={row.metric} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-navy-900">{row.metric}</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-teal-700 tabular-nums">
                    {row.difference}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-600 tabular-nums">
                    {row.interval}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{row.interpretation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* OOF Validation Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-navy-900">
            Earlier Out-of-Fold Validation Comparison (Historical)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Reported separately from the locked-test evaluation above.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Model</th>
                <th className="px-4 py-2.5">ROC-AUC</th>
                <th className="px-4 py-2.5">Average Precision</th>
                <th className="px-4 py-2.5">Brier Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {OOF_VALIDATION_COMPARISON.map((row) => (
                <tr key={row.model} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-navy-900">{row.model}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{row.rocAuc.toFixed(5)}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{row.averagePrecision.toFixed(5)}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{row.brierScore.toFixed(5)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
