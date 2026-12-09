export type CellClass = 'RBC' | 'WBC' | 'Platelet';

export type WBCSubtype =
  | 'Neutrophil'
  | 'Lymphocyte'
  | 'Monocyte'
  | 'Eosinophil'
  | 'Basophil';

export const CELL_CLASSES: CellClass[] = ['RBC', 'WBC', 'Platelet'];

export const WBC_SUBTYPES: WBCSubtype[] = [
  'Neutrophil',
  'Lymphocyte',
  'Monocyte',
  'Eosinophil',
  'Basophil',
];

export const CELL_CLASS_COLORS: Record<CellClass, string> = {
  RBC: '#F43F5E',      // Red / Coral
  WBC: '#8B5CF6',      // Violet
  Platelet: '#F59E0B', // Amber
};

export const WBC_SUBTYPE_COLORS: Record<WBCSubtype, string> = {
  Neutrophil: '#8B5CF6',
  Lymphocyte: '#A78BFA',
  Monocyte: '#2DD4BF',
  Eosinophil: '#38BDF8',
  Basophil: '#C084FC',
};

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CellDetection {
  id: string;
  cellClass: CellClass;
  wbcSubtype?: WBCSubtype;
  confidence: number;
  bbox: BoundingBox;
  normBbox: BoundingBox;
  areaPx: number;
}

export interface PreprocessingOptions {
  targetSize: 640 | 800 | 1024;
  normalize: boolean;
  contrastEnhancement: boolean;
}

export type InferenceMode = 'demo' | 'fastapi';

export interface AnalysisResult {
  imageName: string;
  imageWidth: number;
  imageHeight: number;
  processedWidth: number;
  processedHeight: number;
  inferenceMode: InferenceMode;
  modelName: string;
  processingTimeMs: number;
  detections: CellDetection[];
  preprocessingApplied: PreprocessingOptions;
  notes?: string;
}

export interface SummaryMetrics {
  totalCells: number;
  rbcCount: number;
  wbcCount: number;
  plateletCount: number;
  wbcSubtypes: Record<WBCSubtype, number>;
  avgConfidence: number;
}

export type VisibleClassMap = Record<CellClass, boolean>;
export type TableTypeFilter = 'ALL' | CellClass | WBCSubtype;
