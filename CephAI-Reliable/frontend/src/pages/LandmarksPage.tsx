import { useMemo, useState } from 'react';
import { Download, Eye, EyeOff } from 'lucide-react';
import { RiskBadge, SupportBadge } from '../components/Badges';
import { EmptyAnalysisState } from '../components/EmptyAnalysisState';
import { LandmarkCanvas } from '../components/LandmarkCanvas';
import { downloadExport, getAnalysisImageUrl } from '../services/api';
import type { AnalysisStatusResponse, PageId, RiskLevel } from '../types/api';

interface Props {
  analysis: AnalysisStatusResponse | null;
  previewUrl: string | null;
  onNavigate: (page: PageId) => void;
}

export function LandmarksPage({ analysis, previewUrl, onNavigate }: Props) {
  const result = analysis?.status === 'completed' ? analysis.result : null;
  const landmarks = result?.landmarks ?? [];

  const [showLabels, setShowLabels] = useState(true);
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'ALL'>('ALL');
  const [hiddenNames, setHiddenNames] = useState<Set<string>>(() => new Set());
  const [selectedName, setSelectedName] = useState<string | null>(null);

  const visibleNames = useMemo(() => {
    const next = new Set<string>();
    for (const lm of landmarks) {
      if (hiddenNames.has(lm.name)) continue;
      if (riskFilter !== 'ALL' && lm.reliability.risk_level !== riskFilter) continue;
      next.add(lm.name);
    }
    return next;
  }, [landmarks, hiddenNames, riskFilter]);

  if (!result || !analysis) {
    return (
      <EmptyAnalysisState
        title="No landmark analysis loaded"
        description="Run the cephalometric analysis pipeline first to visualize all 25 predicted landmarks aligned in the radiograph's native coordinate system."
        onNavigate={onNavigate}
      />
    );
  }

  const backendImageUrl = analysis.image_url ?? getAnalysisImageUrl(analysis.analysis_id);

  const selected =
    landmarks.find((lm) => lm.name === selectedName) ?? landmarks[0] ?? null;

  const toggleLandmark = (name: string) => {
    setHiddenNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="section-kicker">Landmark Visualization</div>
          <h1 className="page-title mt-1">Interactive 25-Landmark Overlay</h1>
          <p className="mt-1 text-sm text-slate-600">
            Exact backend pixel coordinates ({result.original_width} × {result.original_height} px) from CephTrace v4.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void downloadExport(analysis.analysis_id, 'csv')}
            className="btn-secondary py-2 px-3.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => void downloadExport(analysis.analysis_id, 'json')}
            className="btn-secondary py-2 px-3.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* Viewer + Inspector */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <LandmarkCanvas
            imageUrl={previewUrl}
            fallbackImageUrl={backendImageUrl}
            imageWidth={result.original_width}
            imageHeight={result.original_height}
            landmarks={landmarks}
            visibleNames={visibleNames}
            selectedName={selected?.name ?? null}
            onSelectLandmark={setSelectedName}
            showLabels={showLabels}
            onToggleLabels={() => setShowLabels((v) => !v)}
          />
        </div>

        {/* Selected Landmark Detail & Toggle Panel */}
        <div className="xl:col-span-4 space-y-5">
          {selected && (
            <div className="card p-5">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Selected Landmark (#{selected.index})
                  </div>
                  <div className="mt-0.5 text-2xl font-bold font-mono text-navy-900">
                    {selected.name}
                  </div>
                </div>
                <RiskBadge level={selected.reliability.risk_level} />
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-slate-500">X Coordinate</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-navy-900 tabular-nums">
                    {selected.x.toFixed(2)} px
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-slate-500">Y Coordinate</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-navy-900 tabular-nums">
                    {selected.y.toFixed(2)} px
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-slate-500">Confidence Score</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-navy-900 tabular-nums">
                    {selected.confidence_score.toFixed(4)}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-slate-500">Risk &gt; 50 px</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-navy-900 tabular-nums">
                    {selected.reliability.risk_over_50 === null
                      ? 'Unknown'
                      : `${(selected.reliability.risk_over_50 * 100).toFixed(1)}%`}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-slate-500">Geometry Median Dev.</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-navy-900 tabular-nums">
                    {selected.geometry
                      ? selected.geometry.geometry_median_deviation.toFixed(3)
                      : 'Excluded'}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-slate-500">Cell98 Score (Rank)</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-navy-900 tabular-nums">
                    {typeof selected.experimental_failure_score === 'number'
                      ? `${selected.experimental_failure_score.toFixed(3)} (#${selected.experimental_review_rank})`
                      : 'Excluded'}
                  </dd>
                </div>
              </dl>

              <div className="mt-3 flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                <span>Support ({selected.reliability.support_count} obs)</span>
                <SupportBadge status={selected.reliability.support_status} />
              </div>
            </div>
          )}

          {/* Filter & Toggle List */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-navy-900">
                Landmarks ({visibleNames.size}/{landmarks.length})
              </h2>
              <button
                type="button"
                onClick={() => setHiddenNames(new Set())}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                Show all
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-3">
              {(['ALL', 'HIGH', 'MEDIUM', 'LOW', 'UNKNOWN'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setRiskFilter(lvl)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                    riskFilter === lvl
                      ? 'bg-navy-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 pr-1">
              {landmarks.map((lm) => {
                const isHidden = hiddenNames.has(lm.name);
                const isSelected = selected?.name === lm.name;
                return (
                  <div
                    key={lm.name}
                    className={`flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg transition-colors ${
                      isSelected ? 'bg-navy-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedName(lm.name)}
                      className="flex items-center gap-2 text-left min-w-0 flex-1"
                    >
                      <span className="font-mono text-xs font-bold text-navy-900 w-16 truncate">
                        {lm.name}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        ({Math.round(lm.x)}, {Math.round(lm.y)})
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={isHidden ? `Show ${lm.name}` : `Hide ${lm.name}`}
                      onClick={() => toggleLandmark(lm.name)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-navy-800"
                    >
                      {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Full 25-Landmark Coordinate Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-navy-900">All Predicted Landmarks (25)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">#</th>
                <th className="px-4 py-2.5">Landmark</th>
                <th className="px-4 py-2.5">X (px)</th>
                <th className="px-4 py-2.5">Y (px)</th>
                <th className="px-4 py-2.5">Confidence</th>
                <th className="px-4 py-2.5">Risk &gt;50 px</th>
                <th className="px-4 py-2.5">Level</th>
                <th className="px-4 py-2.5">Geom. Warning</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {landmarks.map((lm) => (
                <tr
                  key={lm.name}
                  onClick={() => setSelectedName(lm.name)}
                  className={`cursor-pointer transition-colors ${
                    selected?.name === lm.name ? 'bg-teal-50/40' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="px-4 py-2 font-mono text-slate-400">{lm.index}</td>
                  <td className="px-4 py-2 font-mono font-bold text-navy-900">{lm.name}</td>
                  <td className="px-4 py-2 font-mono tabular-nums">{lm.x.toFixed(2)}</td>
                  <td className="px-4 py-2 font-mono tabular-nums">{lm.y.toFixed(2)}</td>
                  <td className="px-4 py-2 font-mono tabular-nums">{lm.confidence_score.toFixed(4)}</td>
                  <td className="px-4 py-2 font-mono tabular-nums">
                    {lm.reliability.risk_over_50 === null
                      ? 'Unknown'
                      : `${(lm.reliability.risk_over_50 * 100).toFixed(1)}%`}
                  </td>
                  <td className="px-4 py-2">
                    <RiskBadge level={lm.reliability.risk_level} />
                  </td>
                  <td className="px-4 py-2">
                    {lm.geometry ? (
                      <span
                        className={`font-semibold ${
                          lm.geometry.geometry_warning ? 'text-amber-700' : 'text-teal-700'
                        }`}
                      >
                        {lm.geometry.geometry_warning ? 'FLAGGED' : 'Normal'}
                      </span>
                    ) : (
                      <span className="text-slate-400">Excluded</span>
                    )}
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
