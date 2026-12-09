import React, { useRef, useState } from 'react';
import { AlertCircle, ImagePlus, Loader2, Play, Sparkles, Upload, X } from 'lucide-react';

interface UploadViewProps {
  previewSrc: string | null;
  previewName: string | null;
  errorMessage: string | null;
  isAnalyzing: boolean;
  progress: number;
  progressLabel: string;
  onSelectFile: (file: File) => void;
  onClearSelection: () => void;
  onAnalyze: () => void;
  onTrySample: () => void;
  onDismissError: () => void;
}

export const UploadView: React.FC<UploadViewProps> = ({
  previewSrc,
  previewName,
  errorMessage,
  isAnalyzing,
  progress,
  progressLabel,
  onSelectFile,
  onClearSelection,
  onAnalyze,
  onTrySample,
  onDismissError,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onSelectFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onSelectFile(file);
  };

  return (
    <section
      aria-label="Upload Blood Smear Image"
      className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center py-8 sm:py-14"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        onChange={handleFileChange}
        aria-label="Upload blood smear image file"
        className="hidden"
      />

      {/* Centered Hero */}
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">
          HemaScan
        </h1>
        <p className="mt-3 text-base text-slate-400 sm:text-lg">
          Upload a blood smear image to detect and count cells
        </p>
      </div>

      {/* Friendly Error Message */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-5 flex w-full items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-sm text-rose-200"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error"
            className="rounded-lg p-1 text-rose-300 transition-colors hover:bg-rose-900/50 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Drag-and-Drop Card or Skeleton Loader during analysis */}
      {isAnalyzing ? (
        <div className="glass-card w-full p-6 sm:p-8">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-sm font-medium text-teal-300">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{progressLabel}</span>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {Math.round(progress)}%
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-400 transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(8, progress))}%` }}
            />
          </div>

          {/* Skeleton preview matching Results Dashboard shape */}
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-2xl border border-slate-800 bg-slate-800/40"
              />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-slate-800/40" />
            <div className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-slate-800/40" />
          </div>
        </div>
      ) : (
        <div className="glass-card w-full p-6 sm:p-8">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            className={`group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-200 ${
              isDragOver
                ? 'border-teal-400 bg-teal-500/10 shadow-[0_0_36px_-8px_rgba(20,184,166,0.45)]'
                : 'border-slate-700/70 bg-slate-950/40 hover:border-teal-400/60 hover:shadow-[0_0_36px_-10px_rgba(20,184,166,0.35)]'
            }`}
          >
            {previewSrc ? (
              <div className="flex w-full flex-col items-center gap-4">
                <div className="relative w-full max-w-md overflow-hidden rounded-xl border border-slate-700/70 bg-slate-950">
                  <img
                    src={previewSrc}
                    alt="Selected blood smear preview"
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={onClearSelection}
                    aria-label="Remove selected image"
                    className="absolute top-2.5 right-2.5 rounded-full border border-slate-700 bg-slate-950/85 p-1.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span className="max-w-xs truncate font-medium text-slate-200">
                    {previewName}
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-medium text-teal-400 transition-colors hover:text-teal-300"
                  >
                    Change file
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-500/25 bg-teal-500/10 text-teal-400 transition-transform duration-200 group-hover:scale-105">
                  <ImagePlus className="h-7 w-7" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-slate-100 sm:text-base">
                  Drag and drop your blood smear image here
                </p>
                <p className="mt-1.5 text-xs text-slate-400">
                  Supports JPG or PNG up to 25 MB
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-teal-500/40 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
                >
                  <Upload className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
                  <span>Browse files</span>
                </button>
              </>
            )}
          </div>

          {/* Primary Actions */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onAnalyze}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-teal-500/20 transition-all hover:from-teal-400 hover:to-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Analyze</span>
            </button>
            <button
              type="button"
              onClick={onTrySample}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/70 px-5 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-teal-500/40 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
            >
              <Sparkles className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <span>Try sample image</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
