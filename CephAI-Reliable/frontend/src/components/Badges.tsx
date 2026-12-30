import type { RiskLevel } from '../types/api';

export function riskColorHex(level: RiskLevel): string {
  switch (level) {
    case 'HIGH':
      return '#dc2626';
    case 'MEDIUM':
      return '#d97706';
    case 'LOW':
      return '#0d9488';
    default:
      return '#64748b';
  }
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  const styles: Record<RiskLevel, string> = {
    HIGH: 'bg-red-50 text-red-700 border border-red-200',
    MEDIUM: 'bg-amber-50 text-amber-700 border border-amber-200',
    LOW: 'bg-teal-50 text-teal-700 border border-teal-200',
    UNKNOWN: 'bg-slate-100 text-slate-600 border border-slate-200',
  };
  const dots: Record<RiskLevel, string> = {
    HIGH: 'bg-red-500',
    MEDIUM: 'bg-amber-500',
    LOW: 'bg-teal-500',
    UNKNOWN: 'bg-slate-400',
  };

  return (
    <span className={`badge-pill ${styles[level]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dots[level]}`} />
      {level}
    </span>
  );
}

export function SupportBadge({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  let cls = 'bg-slate-100 text-slate-600 border border-slate-200';
  if (normalized === 'BETTER SUPPORTED') cls = 'bg-teal-50 text-teal-700 border border-teal-200';
  else if (normalized === 'MODERATE') cls = 'bg-sky-50 text-sky-700 border border-sky-200';
  else if (normalized === 'LIMITED') cls = 'bg-amber-50 text-amber-700 border border-amber-200';
  else if (normalized === 'VERY LIMITED') cls = 'bg-red-50 text-red-700 border border-red-200';

  return <span className={`badge-pill ${cls}`}>{status}</span>;
}

export function QualityFlagBadge({ flag }: { flag: string }) {
  const ok = flag === 'WITHIN_REFERENCE_RANGE';
  return (
    <span
      className={`badge-pill ${
        ok
          ? 'bg-teal-50 text-teal-700 border border-teal-200'
          : 'bg-amber-50 text-amber-700 border border-amber-200'
      }`}
    >
      {flag.replace(/_/g, ' ')}
    </span>
  );
}
