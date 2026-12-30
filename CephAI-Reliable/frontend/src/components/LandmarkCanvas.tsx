import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Maximize2,
  RefreshCw,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { LandmarkRecord } from '../types/api';
import { riskColorHex } from './Badges';

interface Props {
  imageUrl: string | null;
  fallbackImageUrl?: string | null;
  imageWidth: number;
  imageHeight: number;
  landmarks: LandmarkRecord[];
  visibleNames: Set<string>;
  selectedName: string | null;
  onSelectLandmark: (name: string) => void;
  showLabels: boolean;
  onToggleLabels: () => void;
}

export function LandmarkCanvas({
  imageUrl,
  fallbackImageUrl,
  imageWidth,
  imageHeight,
  landmarks,
  visibleNames,
  selectedName,
  onSelectLandmark,
  showLabels,
  onToggleLabels,
}: Props) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  // Ordered candidate image URLs (active blob URL first, backend session image fallback)
  const sources = useMemo(() => {
    const list: string[] = [];
    if (imageUrl) list.push(imageUrl);
    if (fallbackImageUrl && fallbackImageUrl !== imageUrl) list.push(fallbackImageUrl);
    return list;
  }, [imageUrl, fallbackImageUrl]);

  const [sourceIndex, setSourceIndex] = useState(0);
  const [loadState, setLoadState] = useState<'loading' | 'loaded' | 'error'>(
    sources.length > 0 ? 'loading' : 'error',
  );
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const activeSrc = sources[sourceIndex] ?? null;

  // Reset loading state cleanly whenever candidate URLs change
  useEffect(() => {
    setSourceIndex(0);
    setNaturalSize(null);
    setLoadState(sources.length > 0 ? 'loading' : 'error');
  }, [sources.join('|'), retryKey]);

  // Measure viewport box so the image+overlay wrapper always gets explicit pixel dimensions
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      setViewportSize({
        width: Math.max(0, Math.floor(rect.width)),
        height: Math.max(0, Math.floor(rect.height)),
      });
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute fitted display box preserving exact imageWidth : imageHeight aspect ratio
  const fittedSize = useMemo(() => {
    const pad = 24;
    const availW = Math.max(0, viewportSize.width - pad * 2);
    const availH = Math.max(0, viewportSize.height - pad * 2);
    if (availW <= 0 || availH <= 0 || imageWidth <= 0 || imageHeight <= 0) {
      return { width: 0, height: 0 };
    }
    const imgAspect = imageWidth / imageHeight;
    const boxAspect = availW / availH;

    if (imgAspect > boxAspect) {
      return {
        width: Math.floor(availW),
        height: Math.floor(availW / imgAspect),
      };
    }
    return {
      width: Math.floor(availH * imgAspect),
      height: Math.floor(availH),
    };
  }, [viewportSize, imageWidth, imageHeight]);

  const handleZoom = (delta: number) => {
    setScale((prev) => Math.min(8, Math.max(0.5, Number((prev + delta).toFixed(2)))));
  };

  const resetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 0.25 : -0.25;
    handleZoom(factor * Math.max(1, scale * 0.5));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-landmark-marker="true"]')) return;
    dragging.current = true;
    setIsDragging(true);
    lastPos.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastPos.current.x;
    const dy = e.clientY - lastPos.current.y;
    lastPos.current = { x: e.clientX, y: e.clientY };
    setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
  };

  const handlePointerUp = () => {
    dragging.current = false;
    setIsDragging(false);
  };

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
    setLoadState('loaded');
  };

  const handleImageError = () => {
    if (sourceIndex + 1 < sources.length) {
      setSourceIndex((idx) => idx + 1);
      setLoadState('loading');
    } else {
      setLoadState('error');
    }
  };

  // Scale marker radii & labels in native coordinate units so they remain crisp across zoom
  const baseUnit = Math.max(imageWidth, imageHeight);
  const markerRadius = Math.max(6, baseUnit * 0.0072) / Math.pow(scale, 0.45);
  const strokeW = Math.max(1.8, markerRadius * 0.28);
  const labelSize = Math.max(14, baseUnit * 0.017) / Math.pow(scale, 0.45);

  const dimensionMismatch =
    naturalSize !== null &&
    (naturalSize.w !== imageWidth || naturalSize.h !== imageHeight);

  return (
    <div className="card overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-mono font-semibold text-navy-800 tabular-nums">
            {imageWidth} × {imageHeight} px
          </span>
          <span className="text-slate-300">|</span>
          <span>
            Zoom:{' '}
            <strong className="font-mono text-navy-800 tabular-nums">
              {Math.round(scale * 100)}%
            </strong>
          </span>
          {loadState === 'loaded' && (
            <>
              <span className="text-slate-300">|</span>
              <span className="inline-flex items-center gap-1 font-medium text-teal-700">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                Image loaded
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLabels}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              showLabels
                ? 'border-teal-200 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            Labels
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => handleZoom(-0.5)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => handleZoom(0.5)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Interactive Viewer Viewport */}
      <div
        ref={viewportRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative flex h-[540px] sm:h-[640px] w-full select-none items-center justify-center overflow-hidden bg-navy-950 cursor-grab active:cursor-grabbing"
      >
        {/* Loading state */}
        {activeSrc && loadState === 'loading' && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-navy-950/75 text-slate-200">
            <Loader2 className="h-7 w-7 animate-spin text-teal-400" />
            <span className="text-xs font-medium">Loading uploaded radiograph…</span>
          </div>
        )}

        {/* Explicit error / missing image state (never a silent black screen) */}
        {(!activeSrc || loadState === 'error') && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-6">
            <div className="max-w-md rounded-2xl border border-amber-400/40 bg-navy-900/95 p-6 text-center text-slate-100 shadow-2xl">
              <AlertTriangle className="mx-auto h-8 w-8 text-amber-400" />
              <h3 className="mt-3 text-sm font-bold text-white">
                Original radiograph could not be displayed
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {sources.length === 0
                  ? 'No active image source was found for this analysis session. Please re-upload the radiograph in the Analysis Workspace.'
                  : 'Both the local browser preview and the ephemeral backend session image failed to load. The session may have expired or been cleared.'}
              </p>
              {sources.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRetryKey((k) => k + 1)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500 transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Loading Image
                </button>
              )}
            </div>
          </div>
        )}

        {/* Single transformed box containing BOTH native <img> and exact-coordinate <svg> overlay */}
        {activeSrc && fittedSize.width > 0 && fittedSize.height > 0 && (
          <div
            style={{
              width: `${fittedSize.width}px`,
              height: `${fittedSize.height}px`,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
              transformOrigin: 'center center',
              transition: isDragging ? 'none' : 'transform 120ms ease-out',
            }}
            className="relative shrink-0"
          >
            <img
              key={`${activeSrc}-${retryKey}`}
              src={activeSrc}
              alt="Uploaded lateral cephalometric radiograph"
              draggable={false}
              onLoad={handleImageLoad}
              onError={handleImageError}
              className="block h-full w-full object-fill select-none"
            />

            {/* Exact top-left native pixel coordinate SVG overlay */}
            {loadState === 'loaded' && (
              <svg
                viewBox={`0 0 ${imageWidth} ${imageHeight}`}
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full overflow-visible"
                role="img"
                aria-label="Predicted cephalometric landmark markers"
              >
                {landmarks.map((lm) => {
                  if (!visibleNames.has(lm.name)) return null;
                  if (
                    lm.x < 0 ||
                    lm.x >= imageWidth ||
                    lm.y < 0 ||
                    lm.y >= imageHeight
                  ) {
                    return null;
                  }
                  const isSelected = selectedName === lm.name;
                  const color = riskColorHex(lm.reliability.risk_level);
                  const r = isSelected ? markerRadius * 1.45 : markerRadius;

                  return (
                    <g
                      key={lm.name}
                      data-landmark-marker="true"
                      onClick={() => onSelectLandmark(lm.name)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle
                          cx={lm.x}
                          cy={lm.y}
                          r={r * 1.85}
                          fill="none"
                          stroke="#2dd4bf"
                          strokeWidth={strokeW * 1.15}
                          strokeOpacity={0.95}
                        />
                      )}
                      <circle
                        cx={lm.x}
                        cy={lm.y}
                        r={r}
                        fill={color}
                        stroke="#ffffff"
                        strokeWidth={strokeW}
                      />
                      {showLabels && (
                        <text
                          x={lm.x + r * 1.35}
                          y={lm.y - r * 0.55}
                          fill="#ffffff"
                          stroke="#061220"
                          strokeWidth={labelSize * 0.28}
                          paintOrder="stroke"
                          fontSize={labelSize}
                          fontWeight={isSelected ? 700 : 600}
                          fontFamily="Inter, system-ui, sans-serif"
                        >
                          {lm.name}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        )}

        {/* Dimension mismatch warning if ever encountered */}
        {dimensionMismatch && naturalSize && (
          <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-lg border border-amber-300 bg-amber-950/90 px-3 py-1.5 text-[11px] font-medium text-amber-200">
            Warning: Rendered image ({naturalSize.w}×{naturalSize.h}) differs from backend dimensions ({imageWidth}×{imageHeight}).
          </div>
        )}

        {/* Bottom legend overlay */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-xl bg-navy-950/85 px-3 py-1.5 text-[11px] font-medium text-slate-200 backdrop-blur-sm border border-white/10">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500 border border-white/70" />
            HIGH (≥40%)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500 border border-white/70" />
            MEDIUM (20–40%)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-500 border border-white/70" />
            LOW (&lt;20%)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500 border border-white/70" />
            UNKNOWN
          </span>
        </div>
      </div>

      <div className="border-t border-slate-100 bg-white px-4 py-2 text-[11px] text-slate-500">
        Native HTML <code className="font-mono">&lt;img&gt;</code> with synchronized SVG overlay in exact backend pixel coordinates (<code className="font-mono">0..{imageWidth} × 0..{imageHeight}</code>, top-left origin). Scroll to zoom, drag to pan, click any marker to inspect.
      </div>
    </div>
  );
}
