import {
  CELL_CLASS_COLORS,
  CellClass,
  CellDetection,
  SummaryMetrics,
  TableTypeFilter,
  WBC_SUBTYPES,
  WBC_SUBTYPE_COLORS,
  WBCSubtype,
} from '../types/hematology';

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export function validateImageFile(file: {
  name: string;
  type: string;
  size: number;
}): FileValidationResult {
  if (!file || !file.name) {
    return { valid: false, error: 'No file selected.' };
  }

  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime = file.type ? ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) : hasValidExt;

  if (!hasValidExt || !hasValidMime) {
    return {
      valid: false,
      error: `Unsupported file "${file.name}". Please upload a JPG or PNG microscopy image.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: `File "${file.name}" appears to be empty (0 bytes).`,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File "${file.name}" exceeds the 25 MB upload limit.`,
    };
  }

  return { valid: true };
}

export function filterDetectionsByThreshold(
  detections: CellDetection[],
  confidenceThreshold: number
): CellDetection[] {
  return detections.filter((det) => det.confidence >= confidenceThreshold);
}

export function filterDetectionsForTable(
  detections: CellDetection[],
  typeFilter: TableTypeFilter,
  searchQuery: string
): CellDetection[] {
  const q = searchQuery.trim().toLowerCase();
  return detections.filter((det) => {
    if (typeFilter !== 'ALL') {
      if (typeFilter === 'RBC' || typeFilter === 'WBC' || typeFilter === 'Platelet') {
        if (det.cellClass !== typeFilter) return false;
      } else {
        if (det.wbcSubtype !== typeFilter) return false;
      }
    }

    if (q) {
      const label = `${det.id} ${det.cellClass} ${det.wbcSubtype ?? ''}`.toLowerCase();
      if (!label.includes(q)) return false;
    }

    return true;
  });
}

export function computeSummaryMetrics(detections: CellDetection[]): SummaryMetrics {
  const wbcSubtypes: Record<WBCSubtype, number> = {
    Neutrophil: 0,
    Lymphocyte: 0,
    Monocyte: 0,
    Eosinophil: 0,
    Basophil: 0,
  };

  let rbcCount = 0;
  let wbcCount = 0;
  let plateletCount = 0;
  let confidenceSum = 0;

  for (const det of detections) {
    confidenceSum += det.confidence;
    if (det.cellClass === 'RBC') {
      rbcCount += 1;
    } else if (det.cellClass === 'WBC') {
      wbcCount += 1;
      if (det.wbcSubtype && det.wbcSubtype in wbcSubtypes) {
        wbcSubtypes[det.wbcSubtype] += 1;
      }
    } else if (det.cellClass === 'Platelet') {
      plateletCount += 1;
    }
  }

  const totalCells = detections.length;
  return {
    totalCells,
    rbcCount,
    wbcCount,
    plateletCount,
    wbcSubtypes,
    avgConfidence: totalCells > 0 ? confidenceSum / totalCells : 0,
  };
}

export interface DistributionChartDatum {
  name: CellClass;
  count: number;
  percentage: number;
  color: string;
}

export function buildDistributionChartData(metrics: SummaryMetrics): DistributionChartDatum[] {
  const total = metrics.totalCells || 1;
  const rows: Array<{ name: CellClass; count: number }> = [
    { name: 'RBC', count: metrics.rbcCount },
    { name: 'WBC', count: metrics.wbcCount },
    { name: 'Platelet', count: metrics.plateletCount },
  ];

  return rows.map((row) => ({
    name: row.name,
    count: row.count,
    percentage: metrics.totalCells > 0 ? Number(((row.count / total) * 100).toFixed(1)) : 0,
    color: CELL_CLASS_COLORS[row.name],
  }));
}

export interface WbcSubtypeChartDatum {
  subtype: WBCSubtype;
  count: number;
  percentage: number;
  color: string;
}

export function buildWbcSubtypeChartData(metrics: SummaryMetrics): WbcSubtypeChartDatum[] {
  const totalWbc = metrics.wbcCount || 1;
  return WBC_SUBTYPES.map((subtype) => ({
    subtype,
    count: metrics.wbcSubtypes[subtype],
    percentage:
      metrics.wbcCount > 0 ? Number(((metrics.wbcSubtypes[subtype] / totalWbc) * 100).toFixed(1)) : 0,
    color: WBC_SUBTYPE_COLORS[subtype],
  }));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatDetectionsCsv(detections: CellDetection[]): string {
  const header = [
    'cell_id',
    'cell_class',
    'wbc_subtype',
    'confidence',
    'bbox_x',
    'bbox_y',
    'bbox_width',
    'bbox_height',
    'area_px',
  ].join(',');

  const lines = detections.map((det) =>
    [
      escapeCsvCell(det.id),
      escapeCsvCell(det.cellClass),
      escapeCsvCell(det.wbcSubtype ?? ''),
      escapeCsvCell(det.confidence.toFixed(4)),
      escapeCsvCell(Math.round(det.bbox.x)),
      escapeCsvCell(Math.round(det.bbox.y)),
      escapeCsvCell(Math.round(det.bbox.width)),
      escapeCsvCell(Math.round(det.bbox.height)),
      escapeCsvCell(Math.round(det.areaPx)),
    ].join(',')
  );

  return [header, ...lines].join('\n');
}
