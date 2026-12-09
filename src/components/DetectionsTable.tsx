import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Download, ImageDown } from 'lucide-react';
import { formatDetectionsCsv } from '../lib/metrics';
import { CELL_CLASS_COLORS, CellDetection } from '../types/hematology';

interface DetectionsTableProps {
  detections: CellDetection[];
  imageName: string;
  onDownloadAnnotated: () => void;
}

export const DetectionsTable: React.FC<DetectionsTableProps> = ({
  detections,
  imageName,
  onDownloadAnnotated,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleExportCsv = () => {
    const csv = formatDetectionsCsv(detections);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = imageName.replace(/[^a-zA-Z0-9_-]/g, '_');
    a.href = url;
    a.download = `HemaScan_Detections_${safeName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Detections Table" className="glass-card p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="inline-flex items-center gap-2 text-left text-sm font-semibold text-slate-100 transition-colors hover:text-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-lg"
        >
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-teal-400" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
          )}
          <span>Detections</span>
          <span className="text-xs font-normal tabular-nums text-slate-400">
            ({detections.length})
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={detections.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/75 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-teal-500/40 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onDownloadAnnotated}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-500/15 border border-teal-500/35 px-3.5 py-2 text-xs font-medium text-teal-300 transition-colors hover:bg-teal-500/25 hover:text-teal-200 whitespace-nowrap"
          >
            <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download annotated image</span>
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-4 max-h-80 overflow-auto rounded-xl border border-slate-800/90 bg-slate-950/70">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-800 bg-slate-900/95 text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Cell ID
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Type
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium text-right">
                  Confidence
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {detections.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-slate-500">
                    No detections match the current confidence threshold.
                  </td>
                </tr>
              ) : (
                detections.map((det) => (
                  <tr key={det.id} className="text-slate-200 hover:bg-slate-800/35">
                    <td className="px-4 py-2.5 font-medium tabular-nums">{det.id}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className="font-medium"
                        style={{ color: CELL_CLASS_COLORS[det.cellClass] }}
                      >
                        {det.cellClass}
                      </span>
                      {det.wbcSubtype && (
                        <span className="ml-1.5 text-slate-400">· {det.wbcSubtype}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-300">
                      {(det.confidence * 100).toFixed(1)}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
