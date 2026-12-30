import { ArrowRight, UploadCloud } from 'lucide-react';
import type { PageId } from '../types/api';

interface Props {
  title: string;
  description: string;
  onNavigate: (page: PageId) => void;
}

export function EmptyAnalysisState({ title, description, onNavigate }: Props) {
  return (
    <div className="card mx-auto max-w-xl p-10 text-center">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-50 text-navy-700">
        <UploadCloud className="h-7 w-7" />
      </div>
      <h2 className="text-xl font-bold text-navy-900">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
      <p className="mt-2 text-xs text-slate-500">
        No placeholder or synthetic predictions are displayed. Upload a real lateral cephalogram in the analysis workspace to inspect live model outputs.
      </p>
      <button
        type="button"
        onClick={() => onNavigate('analyze')}
        className="btn-teal mt-6"
      >
        Go to Analysis Workspace
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}
