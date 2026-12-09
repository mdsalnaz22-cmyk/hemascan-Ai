import React, { useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { CellCharts } from './components/CellCharts';
import { DetectionsTable } from './components/DetectionsTable';
import { SmearViewer } from './components/SmearViewer';
import { SummaryCards } from './components/SummaryCards';
import { UploadView } from './components/UploadView';
import { SAMPLE_SLIDES } from './data/sampleSlides';
import {
  computeSummaryMetrics,
  filterDetectionsByThreshold,
  validateImageFile,
} from './lib/metrics';
import { analyzeBloodSmear } from './services/detectionApi';
import {
  AnalysisResult,
  CELL_CLASSES,
  CELL_CLASS_COLORS,
  CellClass,
  VisibleClassMap,
} from './types/hematology';

type AppState = 'upload' | 'results';

export default function App() {
  const annotatedCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [viewState, setViewState] = useState<AppState>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('Preprocessing image...');

  const [originalDataUrl, setOriginalDataUrl] = useState<string | null>(null);
  const [preprocessedDataUrl, setPreprocessedDataUrl] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);

  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.55);
  const [visibleClasses, setVisibleClasses] = useState<VisibleClassMap>({
    RBC: true,
    WBC: true,
    Platelet: true,
  });

  const handleSelectFile = (file: File) => {
    const validation = validateImageFile(file);
    if (!validation.valid) {
      setErrorMessage(validation.error ?? 'Please choose a valid JPG or PNG image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) {
        setErrorMessage('Unable to read the selected image.');
        return;
      }
      setErrorMessage(null);
      setSelectedFile(file);
      setPreviewSrc(dataUrl);
      setPreviewName(file.name);
    };
    reader.onerror = () => {
      setErrorMessage(`Could not read "${file.name}". Please try another file.`);
    };
    reader.readAsDataURL(file);
  };

  const runAnalysisFlow = async (imageSrc: string, imageName: string, file?: File) => {
    setErrorMessage(null);
    setIsAnalyzing(true);
    setProgress(18);
    setProgressLabel('Preprocessing image...');

    const stepTimer1 = window.setTimeout(() => {
      setProgress(56);
      setProgressLabel('Detecting blood cells...');
    }, 240);

    const stepTimer2 = window.setTimeout(() => {
      setProgress(84);
      setProgressLabel('Classifying cell types...');
    }, 520);

    try {
      const [payload] = await Promise.all([
        analyzeBloodSmear({ imageSrc, imageName, file }),
        new Promise((resolve) => setTimeout(resolve, 780)),
      ]);

      setProgress(100);
      setOriginalDataUrl(payload.originalDataUrl);
      setPreprocessedDataUrl(payload.preprocessedDataUrl);
      setAnalysisResult(payload.result);
      setConfidenceThreshold(0.55);
      setVisibleClasses({ RBC: true, WBC: true, Platelet: true });
      setViewState('results');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to analyze this image. Please upload a valid JPG or PNG.'
      );
    } finally {
      window.clearTimeout(stepTimer1);
      window.clearTimeout(stepTimer2);
      setIsAnalyzing(false);
      setProgress(0);
    }
  };

  const handleAnalyzeClick = () => {
    if (!previewSrc || !previewName) {
      setErrorMessage('Select or drop a JPG/PNG blood smear image first, or try the sample image.');
      return;
    }
    void runAnalysisFlow(previewSrc, previewName, selectedFile ?? undefined);
  };

  const handleTrySample = () => {
    const sample = SAMPLE_SLIDES[0];
    setSelectedFile(null);
    setPreviewSrc(sample.src);
    setPreviewName('Sample Peripheral Blood Smear.jpg');
    void runAnalysisFlow(sample.src, 'Sample Peripheral Blood Smear.jpg');
  };

  const handleReset = () => {
    setViewState('upload');
    setSelectedFile(null);
    setPreviewSrc(null);
    setPreviewName(null);
    setOriginalDataUrl(null);
    setPreprocessedDataUrl(null);
    setAnalysisResult(null);
    setErrorMessage(null);
  };

  const handleToggleClass = (cellClass: CellClass) => {
    setVisibleClasses((prev) => ({ ...prev, [cellClass]: !prev[cellClass] }));
  };

  const handleDownloadAnnotated = () => {
    const canvas = annotatedCanvasRef.current;
    if (!canvas || !analysisResult) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const safeName = analysisResult.imageName.replace(/[^a-zA-Z0-9_-]/g, '_');
    a.href = url;
    a.download = `HemaScan_Annotated_${safeName}.png`;
    a.click();
  };

  const filteredDetections = useMemo(() => {
    if (!analysisResult) return [];
    return filterDetectionsByThreshold(analysisResult.detections, confidenceThreshold);
  }, [analysisResult, confidenceThreshold]);

  const metrics = useMemo(
    () => computeSummaryMetrics(filteredDetections),
    [filteredDetections]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#0b1220] text-slate-100">
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
        {viewState === 'upload' || !analysisResult ? (
          <UploadView
            previewSrc={previewSrc}
            previewName={previewName}
            errorMessage={errorMessage}
            isAnalyzing={isAnalyzing}
            progress={progress}
            progressLabel={progressLabel}
            onSelectFile={handleSelectFile}
            onClearSelection={() => {
              setSelectedFile(null);
              setPreviewSrc(null);
              setPreviewName(null);
            }}
            onAnalyze={handleAnalyzeClick}
            onTrySample={handleTrySample}
            onDismissError={() => setErrorMessage(null)}
          />
        ) : (
          <div className="space-y-6">
            {/* Minimal Single-Screen Results Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-50">
                  HemaScan
                </h1>
                <p className="mt-0.5 text-xs text-slate-400">{analysisResult.imageName}</p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-teal-400/50 hover:bg-slate-800 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
              >
                <RotateCcw className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
                <span>Analyze new image</span>
              </button>
            </div>

            {/* Top Row: 4 Summary Cards */}
            <SummaryCards metrics={metrics} />

            {/* Controls Bar */}
            <section
              aria-label="Detection Controls"
              className="glass-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="flex flex-1 flex-col gap-1.5 sm:max-w-sm">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="confidence-slider" className="font-medium text-slate-300">
                    Confidence threshold
                  </label>
                  <span className="font-semibold tabular-nums text-teal-300">
                    {(confidenceThreshold * 100).toFixed(0)}%
                  </span>
                </div>
                <input
                  id="confidence-slider"
                  type="range"
                  min={0.25}
                  max={0.95}
                  step={0.01}
                  value={confidenceThreshold}
                  onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-teal-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {CELL_CLASSES.map((cls) => {
                  const checked = visibleClasses[cls];
                  const label = cls === 'Platelet' ? 'Platelets' : cls;
                  return (
                    <label
                      key={cls}
                      className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200 select-none"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleClass(cls)}
                        className="h-4 w-4 rounded border-slate-600 accent-teal-400"
                      />
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: CELL_CLASS_COLORS[cls] }}
                      />
                      <span>{label}</span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Main Two-Column Area */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <SmearViewer
                  canvasRef={annotatedCanvasRef}
                  originalDataUrl={originalDataUrl}
                  preprocessedDataUrl={preprocessedDataUrl}
                  result={analysisResult}
                  filteredDetections={filteredDetections}
                  visibleClasses={visibleClasses}
                />
              </div>
              <div className="lg:col-span-5">
                <CellCharts metrics={metrics} />
              </div>
            </div>

            {/* Collapsed-by-default Detections Table + Exports */}
            <DetectionsTable
              detections={filteredDetections}
              imageName={analysisResult.imageName}
              onDownloadAnnotated={handleDownloadAnnotated}
            />
          </div>
        )}
      </main>

      <footer className="py-5 text-center">
        <p className="text-xs text-slate-500">
          For research and educational use only.
        </p>
      </footer>
    </div>
  );
}
