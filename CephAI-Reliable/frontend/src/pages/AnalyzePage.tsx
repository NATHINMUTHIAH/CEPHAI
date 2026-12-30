import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  ShieldAlert,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { RiskBadge } from '../components/Badges';
import { downloadExport } from '../services/api';
import type { AnalysisStatusResponse, PageId, StageStatus } from '../types/api';

interface Props {
  selectedFile: File | null;
  previewUrl: string | null;
  analysis: AnalysisStatusResponse | null;
  isSubmitting: boolean;
  isProcessing: boolean;
  error: string | null;
  onSelectFile: (file: File | null) => void;
  onStartAnalysis: () => void;
  onClearSession: () => void;
  onNavigate: (page: PageId) => void;
}

function StageIcon({ status }: { status: StageStatus }) {
  switch (status) {
    case 'completed':
      return <CheckCircle2 className="h-5 w-5 text-teal-600 shrink-0" />;
    case 'running':
      return <Loader2 className="h-5 w-5 text-navy-700 animate-spin shrink-0" />;
    case 'failed':
      return <XCircle className="h-5 w-5 text-red-600 shrink-0" />;
    case 'skipped':
      return <Clock className="h-5 w-5 text-slate-300 shrink-0" />;
    default:
      return <span className="h-5 w-5 rounded-full border-2 border-slate-200 shrink-0" />;
  }
}

export function AnalyzePage({
  selectedFile,
  previewUrl,
  analysis,
  isSubmitting,
  isProcessing,
  error,
  onSelectFile,
  onStartAnalysis,
  onClearSession,
  onNavigate,
}: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const acceptFile = (file: File | null) => {
    if (!file) return;
    const ext = file.name.toLowerCase().split('.').pop();
    if (!ext || !['png', 'jpg', 'jpeg'].includes(ext)) {
      onSelectFile(null);
      setExportErr('Unsupported file type. Please choose a PNG or JPEG lateral cephalogram.');
      return;
    }
    setExportErr(null);
    onSelectFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    acceptFile(dropped);
  };

  const handleExport = async (format: 'csv' | 'json') => {
    if (!analysis) return;
    setExportErr(null);
    try {
      await downloadExport(analysis.analysis_id, format);
    } catch (err) {
      setExportErr(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const res = analysis?.status === 'completed' ? analysis.result : null;
  const typeResult = res?.image_type ?? analysis?.result?.image_type;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="section-kicker">Analysis Workspace</div>
          <h1 className="page-title mt-1">Cephalometric Reliability Analysis</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Upload a lateral cephalometric radiograph (PNG or JPEG, max 50 MB). Images are processed locally in ephemeral memory with no permanent storage.
          </p>
        </div>
        {(selectedFile || analysis) && (
          <button
            type="button"
            onClick={() => void onClearSession()}
            disabled={isProcessing}
            className="btn-secondary py-2 px-3.5 text-xs text-red-700 hover:bg-red-50 hover:border-red-200 self-start sm:self-auto"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Session
          </button>
        )}
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload & Preview Column */}
        <div className="lg:col-span-6 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => !isProcessing && inputRef.current?.click()}
            className={`card p-8 text-center transition-all cursor-pointer border-2 border-dashed ${
              dragOver
                ? 'border-teal-500 bg-teal-50/50'
                : 'border-slate-300 hover:border-navy-400 hover:bg-white'
            } ${isProcessing ? 'opacity-60 pointer-events-none' : ''}`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".png,.jpg,.jpeg,image/png,image/jpeg"
              className="hidden"
              onChange={(e) => acceptFile(e.target.files?.[0] ?? null)}
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-50 text-navy-700">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="mt-4 text-sm font-semibold text-navy-900">
              Drag &amp; drop a lateral cephalogram here, or click to browse
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports PNG, JPG, JPEG · Minimum 64×64 px · Max 50 MB
            </p>
            {selectedFile && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-mono text-navy-800">
                {selectedFile.name} · {(selectedFile.size / 1024).toFixed(1)} KB
              </div>
            )}
          </div>

          {previewUrl && (
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 text-xs text-slate-600">
                <span className="font-semibold text-navy-800">Uploaded Radiograph Preview</span>
                {res?.image_integrity?.width && (
                  <span className="font-mono tabular-nums">
                    {res.image_integrity.format} · {res.image_integrity.width} × {res.image_integrity.height} px
                  </span>
                )}
              </div>
              <div className="flex items-center justify-center bg-navy-950 p-3 max-h-[420px] overflow-hidden">
                <img
                  src={previewUrl}
                  alt="Uploaded radiograph preview"
                  className="max-h-[396px] w-auto object-contain rounded"
                />
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={!selectedFile || isProcessing}
            onClick={() => void onStartAnalysis()}
            className="btn-primary w-full py-3.5 text-sm"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isSubmitting ? 'Validating upload...' : 'Running reliability pipeline...'}
              </>
            ) : (
              <>
                Run CephAI-Reliable Analysis
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          {(error || exportErr) && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-red-600" />
              <div>{error || exportErr}</div>
            </div>
          )}
        </div>

        {/* Live Backend Processing Pipeline Column */}
        <div className="lg:col-span-6 space-y-5">
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-navy-900">Processing Pipeline</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Stages update strictly from live backend confirmations.
                </p>
              </div>
              {analysis && (
                <span
                  className={`badge-pill ${
                    analysis.status === 'completed'
                      ? 'bg-teal-50 text-teal-700 border border-teal-200'
                      : analysis.status === 'rejected' || analysis.status === 'failed'
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-navy-50 text-navy-700 border border-navy-200'
                  }`}
                >
                  {analysis.status.toUpperCase()}
                </span>
              )}
            </div>

            {analysis ? (
              <ol className="mt-5 space-y-3">
                {analysis.stages.map((st, idx) => (
                  <li
                    key={st.key}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                      st.status === 'running'
                        ? 'border-navy-200 bg-navy-50/60'
                        : st.status === 'completed'
                        ? 'border-teal-100 bg-teal-50/30'
                        : st.status === 'failed'
                        ? 'border-red-200 bg-red-50/50'
                        : 'border-slate-100 bg-slate-50/40'
                    }`}
                  >
                    <StageIcon status={st.status} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-navy-900">
                          {idx + 1}. {st.label}
                        </span>
                        {st.elapsed_ms !== null && (
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                            {st.elapsed_ms >= 1000
                              ? `${(st.elapsed_ms / 1000).toFixed(2)}s`
                              : `${Math.round(st.elapsed_ms)}ms`}
                          </span>
                        )}
                      </div>
                      {st.message && (
                        <p className="mt-0.5 text-xs text-slate-600">{st.message}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
                Upload a radiograph and click <strong>Run CephAI-Reliable Analysis</strong> to begin the 7-stage backend pipeline.
              </div>
            )}

            {/* Rejection / Failure Notices */}
            {analysis?.status === 'rejected' && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-2.5">
                <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <div className="font-semibold">Radiograph Rejected</div>
                  <p className="mt-1 text-xs leading-relaxed">
                    {analysis.rejection_reason}
                  </p>
                </div>
              </div>
            )}

            {analysis?.status === 'failed' && analysis.error && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-2.5">
                <XCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-600" />
                <div>{analysis.error}</div>
              </div>
            )}
          </div>

          {/* BiomedCLIP Verification Card */}
          {typeResult && typeResult.scores && Object.keys(typeResult.scores).length > 0 && (
            <div className="card p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-navy-900">BiomedCLIP Image-Type Check</h3>
                <span
                  className={`badge-pill ${
                    typeResult.accepted_candidate
                      ? 'bg-teal-50 text-teal-700 border border-teal-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {typeResult.accepted_candidate ? 'ACCEPTED' : 'REJECTED'}
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {Object.entries(typeResult.scores)
                  .sort((a, b) => b[1] - a[1])
                  .map(([cls, score]) => (
                    <div key={cls} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{cls.replace(/_/g, ' ')}</span>
                        <span className="font-mono text-navy-800 tabular-nums">
                          {(score * 100).toFixed(2)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            cls === 'lateral_cephalogram' ? 'bg-teal-500' : 'bg-slate-400'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0.5, score * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Completed Result Summary */}
      {res && analysis && (
        <div className="space-y-5">
          {res.degraded && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <div className="font-bold">Degraded Detector Inference (Stage 0)</div>
                <p className="mt-0.5 text-xs leading-relaxed">
                  One or more supporting CephTrace Stage 0 components did not complete successfully. Landmark predictions are retained, but this result requires additional manual review.
                </p>
              </div>
            </div>
          )}

          <div className="card p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="section-kicker">Analysis Complete</div>
                <h2 className="text-xl font-bold text-navy-900 mt-0.5 flex items-center gap-3">
                  Summary Results
                  <RiskBadge level={res.image_reliability.review_priority} />
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleExport('csv')}
                  className="btn-secondary py-2 px-3.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('json')}
                  className="btn-secondary py-2 px-3.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: 'Landmarks Detected', value: String(res.image_reliability.total_landmarks) },
                { label: 'High-Risk Flags', value: String(res.image_reliability.high_risk_landmarks) },
                { label: 'Medium-Risk Flags', value: String(res.image_reliability.medium_risk_landmarks) },
                {
                  label: 'Geometry Warnings',
                  value:
                    res.geometry_screening.status === 'AVAILABLE'
                      ? String(res.geometry_screening.warning_landmark_count ?? 0)
                      : 'N/A',
                },
                {
                  label: 'Image Quality',
                  value:
                    res.image_quality.quality_screening_status === 'REVIEW_INDICATED'
                      ? 'Review'
                      : 'In Range',
                },
              ].map((m) => (
                <div key={m.label} className="rounded-xl bg-slate-50 border border-slate-100 p-4">
                  <div className="text-xs font-medium text-slate-500">{m.label}</div>
                  <div className="mt-1.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
                    {m.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              {(
                [
                  ['landmarks', 'Inspect Landmark Overlay'],
                  ['reliability', 'Open Reliability Dashboard'],
                  ['geometry', 'View Geometry Consistency'],
                  ['quality', 'View Image Quality'],
                  ['experimental', 'View Experimental Cell98'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy-800 hover:border-teal-300 hover:bg-teal-50/60 transition-colors"
                >
                  {label}
                  <ArrowRight className="h-3.5 w-3.5 text-teal-600" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
