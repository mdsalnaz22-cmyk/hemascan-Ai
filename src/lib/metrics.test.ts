import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDistributionChartData,
  buildWbcSubtypeChartData,
  computeSummaryMetrics,
  filterDetectionsByThreshold,
  filterDetectionsForTable,
  formatDetectionsCsv,
  validateImageFile,
} from './metrics';
import { CellDetection } from '../types/hematology';

const SAMPLE_DETECTIONS: CellDetection[] = [
  {
    id: 'WBC-001',
    cellClass: 'WBC',
    wbcSubtype: 'Neutrophil',
    confidence: 0.94,
    bbox: { x: 100, y: 120, width: 85, height: 82 },
    normBbox: { x: 0.125, y: 0.2, width: 0.106, height: 0.136 },
    areaPx: 6970,
  },
  {
    id: 'WBC-002',
    cellClass: 'WBC',
    wbcSubtype: 'Eosinophil',
    confidence: 0.72,
    bbox: { x: 300, y: 150, width: 80, height: 80 },
    normBbox: { x: 0.375, y: 0.25, width: 0.1, height: 0.133 },
    areaPx: 6400,
  },
  {
    id: 'RBC-001',
    cellClass: 'RBC',
    confidence: 0.89,
    bbox: { x: 20, y: 30, width: 42, height: 40 },
    normBbox: { x: 0.025, y: 0.05, width: 0.052, height: 0.066 },
    areaPx: 1680,
  },
  {
    id: 'PLT-001',
    cellClass: 'Platelet',
    confidence: 0.48,
    bbox: { x: 400, y: 320, width: 14, height: 14 },
    normBbox: { x: 0.5, y: 0.533, width: 0.0175, height: 0.023 },
    areaPx: 196,
  },
];

test('validateImageFile accepts valid JPG and PNG and rejects bad formats', () => {
  assert.equal(validateImageFile({ name: 'smear.jpg', type: 'image/jpeg', size: 1024 }).valid, true);
  assert.equal(validateImageFile({ name: 'smear.PNG', type: 'image/png', size: 2048 }).valid, true);
  assert.equal(validateImageFile({ name: 'notes.txt', type: 'text/plain', size: 512 }).valid, false);
  assert.equal(validateImageFile({ name: 'empty.png', type: 'image/png', size: 0 }).valid, false);
});

test('filterDetectionsByThreshold updates counts and subtype breakdowns accurately', () => {
  const at50 = filterDetectionsByThreshold(SAMPLE_DETECTIONS, 0.5);
  assert.equal(at50.length, 3);
  const metrics50 = computeSummaryMetrics(at50);
  assert.equal(metrics50.totalCells, 3);
  assert.equal(metrics50.wbcCount, 2);
  assert.equal(metrics50.rbcCount, 1);
  assert.equal(metrics50.plateletCount, 0);
  assert.equal(metrics50.wbcSubtypes.Neutrophil, 1);
  assert.equal(metrics50.wbcSubtypes.Eosinophil, 1);

  const at85 = filterDetectionsByThreshold(SAMPLE_DETECTIONS, 0.85);
  assert.equal(at85.length, 2);
});

test('filterDetectionsForTable supports class, subtype, and ID filtering', () => {
  assert.equal(filterDetectionsForTable(SAMPLE_DETECTIONS, 'WBC', '').length, 2);
  assert.equal(filterDetectionsForTable(SAMPLE_DETECTIONS, 'Eosinophil', '').length, 1);
  assert.equal(filterDetectionsForTable(SAMPLE_DETECTIONS, 'ALL', 'PLT-001').length, 1);
});

test('chart builders and CSV formatter produce accurate structured outputs', () => {
  const metrics = computeSummaryMetrics(SAMPLE_DETECTIONS);
  const dist = buildDistributionChartData(metrics);
  assert.equal(dist.find((d) => d.name === 'WBC')?.count, 2);

  const wbcChart = buildWbcSubtypeChartData(metrics);
  assert.equal(wbcChart.find((d) => d.subtype === 'Neutrophil')?.percentage, 50);

  const csv = formatDetectionsCsv(SAMPLE_DETECTIONS);
  const lines = csv.split('\n');
  assert.equal(lines.length, 5);
  assert.ok(lines[0].startsWith('cell_id,cell_class,wbc_subtype,confidence'));
  assert.ok(lines[1].includes('WBC-001,WBC,Neutrophil,0.9400'));
});
