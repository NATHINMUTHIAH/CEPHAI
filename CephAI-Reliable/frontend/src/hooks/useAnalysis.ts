import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteAnalysis,
  fetchAnalysis,
  uploadForAnalysis,
} from '../services/api';
import type { AnalysisStatusResponse } from '../types/api';

const ACTIVE_STATUSES = new Set(['queued', 'processing']);

export function useAnalysis() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisStatusResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollTimer = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimer.current !== null) {
      window.clearTimeout(pollTimer.current);
      pollTimer.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPolling();
    };
  }, [stopPolling]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const poll = useCallback(
    async (analysisId: string) => {
      try {
        const snapshot = await fetchAnalysis(analysisId);
        setAnalysis(snapshot);
        if (ACTIVE_STATUSES.has(snapshot.status)) {
          pollTimer.current = window.setTimeout(() => {
            void poll(analysisId);
          }, 700);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to retrieve analysis status.');
      }
    },
    [],
  );

  const selectFile = useCallback(
    (file: File | null) => {
      stopPolling();
      setError(null);
      setAnalysis(null);
      setSelectedFile(file);
      setPreviewUrl(file ? URL.createObjectURL(file) : null);
    },
    [stopPolling],
  );

  const startAnalysis = useCallback(async () => {
    if (!selectedFile) return;
    stopPolling();
    setError(null);
    setIsSubmitting(true);
    try {
      const initial = await uploadForAnalysis(selectedFile);
      setAnalysis(initial);
      if (ACTIVE_STATUSES.has(initial.status)) {
        pollTimer.current = window.setTimeout(() => {
          void poll(initial.analysis_id);
        }, 500);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedFile, stopPolling, poll]);

  const clearSession = useCallback(async () => {
    stopPolling();
    const id = analysis?.analysis_id;
    setAnalysis(null);
    setSelectedFile(null);
    setError(null);
    setPreviewUrl(null);
    if (id) {
      try {
        await deleteAnalysis(id);
      } catch {
        // Ignore cleanup failure for expired sessions
      }
    }
  }, [analysis?.analysis_id, stopPolling]);

  const isProcessing =
    isSubmitting || (analysis !== null && ACTIVE_STATUSES.has(analysis.status));

  return {
    selectedFile,
    previewUrl,
    analysis,
    isSubmitting,
    isProcessing,
    error,
    selectFile,
    startAnalysis,
    clearSession,
  };
}
