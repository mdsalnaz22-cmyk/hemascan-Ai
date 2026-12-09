import React, { useEffect, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  AnalysisResult,
  CELL_CLASS_COLORS,
  CellDetection,
  VisibleClassMap,
} from '../types/hematology';

interface SmearViewerProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  originalDataUrl: string | null;
  preprocessedDataUrl: string | null;
  result: AnalysisResult;
  filteredDetections: CellDetection[];
  visibleClasses: VisibleClassMap;
}

export const SmearViewer: React.FC<SmearViewerProps> = ({
  canvasRef,
  originalDataUrl,
  preprocessedDataUrl,
  result,
  filteredDetections,
  visibleClasses,
}) => {
  const [viewMode, setViewMode] = useState<'annotated' | 'original'>('annotated');
  const [zoom, setZoom] = useState<number>(1);
  const [hoveredCell, setHoveredCell] = useState<CellDetection | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !preprocessedDataUrl) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      canvas.width = result.processedWidth;
      canvas.height = result.processedHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const scaleFactor = Math.max(0.85, canvas.width / 800);
      const lineWidth = Math.max(1.5, 2 * scaleFactor);
      const fontSize = Math.round(11 * scaleFactor);
      ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;

      const visibleDetections = filteredDetections.filter(
        (d) => visibleClasses[d.cellClass]
      );

      for (const det of visibleDetections) {
        const isHovered = det.id === hoveredCell?.id;
        const color = CELL_CLASS_COLORS[det.cellClass];
        const { x, y, width, height } = det.bbox;

        ctx.save();
        ctx.strokeStyle = isHovered ? '#FFFFFF' : color;
        ctx.lineWidth = isHovered ? lineWidth * 1.8 : lineWidth;
        if (isHovered) {
          ctx.fillStyle = `${color}28`;
          ctx.fillRect(x, y, width, height);
        }
        ctx.strokeRect(x, y, width, height);

        const showTag =
          isHovered ||
          det.cellClass === 'WBC' ||
          det.cellClass === 'Platelet' ||
          visibleDetections.length <= 45;

        if (showTag) {
          const label =
            det.cellClass === 'WBC' && det.wbcSubtype
              ? `${det.wbcSubtype} ${(det.confidence * 100).toFixed(0)}%`
              : `${det.cellClass === 'Platelet' ? 'PLT' : det.cellClass} ${(det.confidence * 100).toFixed(0)}%`;

          const textW = ctx.measureText(label).width;
          const padX = 5 * scaleFactor;
          const tagH = fontSize + 6 * scaleFactor;
          const tagW = textW + padX * 2;
          const tagY = y - tagH >= 0 ? y - tagH : y;

          ctx.fillStyle = isHovered ? '#0F172A' : color;
          ctx.fillRect(x, tagY, tagW, tagH);

          ctx.fillStyle = isHovered || det.cellClass === 'WBC' || det.cellClass === 'RBC' ? '#FFFFFF' : '#0b1220';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, x + padX, tagY + tagH / 2);
        }
        ctx.restore();
      }
    };
    img.src = preprocessedDataUrl;
  }, [canvasRef, preprocessedDataUrl, result, filteredDetections, visibleClasses, hoveredCell]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const hit = filteredDetections.find((det) => {
      if (!visibleClasses[det.cellClass]) return false;
      const b = det.bbox;
      return x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
    });
    setHoveredCell(hit ?? null);
  };

  return (
    <div className="glass-card flex flex-col p-5">
      {/* Viewer Top Bar: Annotated/Original Toggle + Zoom Controls */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-700/60 bg-slate-950/60 p-1">
          <button
            type="button"
            onClick={() => setViewMode('annotated')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              viewMode === 'annotated'
                ? 'bg-teal-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Annotated
          </button>
          <button
            type="button"
            onClick={() => setViewMode('original')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              viewMode === 'original'
                ? 'bg-teal-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Original
          </button>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/60 bg-slate-950/60 p-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-35"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="min-w-[3.25rem] text-center text-xs font-medium tabular-nums text-slate-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            disabled={zoom >= 3}
            aria-label="Zoom in"
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-35"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Reset zoom"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Viewport */}
      <div className="relative aspect-[4/3] w-full overflow-auto rounded-xl border border-slate-800/90 bg-slate-950">
        <div
          className="flex h-full w-full items-center justify-center transition-transform duration-150 origin-top-left"
          style={{
            width: `${zoom * 100}%`,
            height: `${zoom * 100}%`,
          }}
        >
          {/* Keep canvas mounted when switching to Original so Download Annotated Image always works */}
          <canvas
            ref={canvasRef}
            data-testid="annotated-smear-canvas"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoveredCell(null)}
            className={`h-full w-full cursor-crosshair object-contain ${
              viewMode === 'annotated' ? 'block' : 'hidden'
            }`}
          />
          {viewMode === 'original' && originalDataUrl && (
            <img
              src={originalDataUrl}
              alt="Original blood smear image"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          )}
        </div>

        {viewMode === 'annotated' && hoveredCell && (
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-100 shadow-lg">
            <span className="font-semibold">{hoveredCell.id}</span>
            <span className="mx-1.5 text-slate-500">·</span>
            <span>
              {hoveredCell.cellClass}
              {hoveredCell.wbcSubtype ? ` (${hoveredCell.wbcSubtype})` : ''}
            </span>
            <span className="mx-1.5 text-slate-500">·</span>
            <span className="tabular-nums text-teal-300">
              {(hoveredCell.confidence * 100).toFixed(1)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
