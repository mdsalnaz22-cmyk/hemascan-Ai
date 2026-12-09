import {
  AnalysisResult,
  CellClass,
  CellDetection,
  PreprocessingOptions,
  WBCSubtype,
} from '../types/hematology';

interface BlobStats {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
  sumX: number;
  sumY: number;
  sumR: number;
  sumG: number;
  sumB: number;
  darkVioletCount: number;
}

/**
 * Computes aspect-preserving target dimensions where longest side equals targetSize.
 */
export function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  targetSize: number
): { width: number; height: number } {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return { width: targetSize, height: targetSize };
  }
  const scale = targetSize / Math.max(srcWidth, srcHeight);
  return {
    width: Math.max(32, Math.round(srcWidth * scale)),
    height: Math.max(32, Math.round(srcHeight * scale)),
  };
}

/**
 * Pure pixel-buffer preprocessing (channel normalization + local contrast enhancement).
 */
export function applyImagePreprocessing(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: PreprocessingOptions
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  const pixelCount = width * height;
  if (pixelCount === 0) return out;

  if (options.normalize) {
    // Illumination normalization preserving neutral white balance across R/G/B
    let minL = 255;
    let maxL = 0;

    for (let i = 0; i < rgba.length; i += 8) {
      const luma = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
      if (luma < minL) minL = luma;
      if (luma > maxL) maxL = luma;
    }

    const span = Math.max(32, maxL - minL);
    for (let i = 0; i < out.length; i += 4) {
      out[i] = Math.min(255, Math.max(0, Math.round(((out[i] - minL) * 255) / span)));
      out[i + 1] = Math.min(255, Math.max(0, Math.round(((out[i + 1] - minL) * 255) / span)));
      out[i + 2] = Math.min(255, Math.max(0, Math.round(((out[i + 2] - minL) * 255) / span)));
    }
  }

  if (options.contrastEnhancement) {
    // CLAHE-inspired luminance histogram equalization with clip limit
    const hist = new Uint32Array(256);
    const lumaArr = new Uint8Array(pixelCount);

    for (let p = 0; p < pixelCount; p++) {
      const idx = p * 4;
      const y = Math.round(0.299 * out[idx] + 0.587 * out[idx + 1] + 0.114 * out[idx + 2]);
      lumaArr[p] = y;
      hist[y] += 1;
    }

    const clipLimit = Math.max(10, Math.floor((pixelCount / 256) * 3.0));
    let excess = 0;
    for (let b = 0; b < 256; b++) {
      if (hist[b] > clipLimit) {
        excess += hist[b] - clipLimit;
        hist[b] = clipLimit;
      }
    }
    const redist = Math.floor(excess / 256);
    for (let b = 0; b < 256; b++) {
      hist[b] += redist;
    }

    const cdf = new Float32Array(256);
    let running = 0;
    for (let b = 0; b < 256; b++) {
      running += hist[b];
      cdf[b] = running / Math.max(1, running === 0 ? 1 : pixelCount);
    }
    const totalCdf = cdf[255] || 1;
    const lut = new Uint8Array(256);
    for (let b = 0; b < 256; b++) {
      const eq = Math.round((cdf[b] / totalCdf) * 255);
      // Blend 55% equalized + 45% original to preserve stained smear hue balance
      lut[b] = Math.min(255, Math.max(0, Math.round(eq * 0.55 + b * 0.45)));
    }

    for (let p = 0; p < pixelCount; p++) {
      const idx = p * 4;
      const oldY = Math.max(1, lumaArr[p]);
      const newY = lut[lumaArr[p]];
      const ratio = newY / oldY;
      out[idx] = Math.min(255, Math.max(0, Math.round(out[idx] * ratio)));
      out[idx + 1] = Math.min(255, Math.max(0, Math.round(out[idx + 1] * ratio)));
      out[idx + 2] = Math.min(255, Math.max(0, Math.round(out[idx + 2] * ratio)));
    }
  }

  return out;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function classifyWbcSubtype(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  haloX0: number,
  haloY0: number,
  haloX1: number,
  haloY1: number,
  nucBlob: BlobStats,
  totalArea: number
): { subtype: WBCSubtype; confidence: number } {
  let orangeGranules = 0;
  let deepDarkPurple = 0;
  let blueCytoplasm = 0;
  let haloPixels = 0;

  // Sample strictly within the perinuclear cytoplasm zone to avoid neighboring RBCs
  const innerX0 = clamp(nucBlob.minX - 4, haloX0, width - 1);
  const innerY0 = clamp(nucBlob.minY - 4, haloY0, height - 1);
  const innerX1 = clamp(nucBlob.maxX + 4, 0, haloX1);
  const innerY1 = clamp(nucBlob.maxY + 4, 0, haloY1);

  for (let y = innerY0; y <= innerY1; y++) {
    for (let x = innerX0; x <= innerX1; x++) {
      const i = (y * width + x) * 4;
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      haloPixels += 1;

      // Rich orange-red eosinophil granules (much stronger saturation than salmon RBCs)
      if (r > 162 && g >= 65 && g <= 145 && b < 105 && r - b > 64 && r - g > 26) {
        orangeGranules += 1;
      }
      if (luma < 86 && b > g + 8 && r > g * 0.8) {
        deepDarkPurple += 1;
      }
      if (b > r + 10 && b > g + 8 && luma > 118 && luma < 208) {
        blueCytoplasm += 1;
      }
    }
  }

  const nucW = Math.max(1, nucBlob.maxX - nucBlob.minX + 1);
  const nucH = Math.max(1, nucBlob.maxY - nucBlob.minY + 1);
  const nucBoxArea = nucW * nucH;
  const fillRatio = nucBlob.area / nucBoxArea;
  const aspect = Math.max(nucW / nucH, nucH / nucW);
  const areaFrac = nucBlob.area / Math.max(1, totalArea);

  const orangeRatio = orangeGranules / Math.max(1, haloPixels);
  const darkPurpleRatio = deepDarkPurple / Math.max(1, nucBlob.area);
  const blueCytoRatio = blueCytoplasm / Math.max(1, haloPixels);

  if (orangeRatio > 0.055) {
    return { subtype: 'Eosinophil', confidence: clamp(0.86 + orangeRatio * 0.7, 0.80, 0.96) };
  }
  if (darkPurpleRatio > 0.72 && fillRatio > 0.60) {
    return { subtype: 'Basophil', confidence: clamp(0.82 + darkPurpleRatio * 0.14, 0.78, 0.95) };
  }
  if (areaFrac > 0.0085 && (blueCytoRatio > 0.06 || fillRatio < 0.68)) {
    return { subtype: 'Monocyte', confidence: clamp(0.84 + blueCytoRatio * 0.25, 0.77, 0.94) };
  }
  if (fillRatio >= 0.56 && aspect < 1.32 && areaFrac <= 0.0085) {
    return { subtype: 'Lymphocyte', confidence: clamp(0.87 + (fillRatio - 0.55) * 0.22, 0.80, 0.97) };
  }
  return { subtype: 'Neutrophil', confidence: clamp(0.86 + (1 - fillRatio) * 0.16, 0.78, 0.96) };
}

function extractConnectedComponents(
  mask: Uint8Array,
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  minArea: number
): BlobStats[] {
  const visited = new Uint8Array(width * height);
  const blobs: BlobStats[] = [];
  const queue = new Int32Array(width * height);

  for (let startIdx = 0; startIdx < mask.length; startIdx++) {
    if (mask[startIdx] === 0 || visited[startIdx] === 1) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;
    visited[startIdx] = 1;

    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let area = 0;
    let sumX = 0;
    let sumY = 0;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let darkVioletCount = 0;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;

      area += 1;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const p = idx * 4;
      const r = rgba[p];
      const g = rgba[p + 1];
      const b = rgba[p + 2];
      sumR += r;
      sumG += g;
      sumB += b;
      if (0.299 * r + 0.587 * g + 0.114 * b < 105) {
        darkVioletCount += 1;
      }

      // 8-neighborhood
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const nIdx = ny * width + nx;
          if (mask[nIdx] === 1 && visited[nIdx] === 0) {
            visited[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }
    }

    if (area >= minArea) {
      blobs.push({
        minX,
        minY,
        maxX,
        maxY,
        area,
        sumX,
        sumY,
        sumR,
        sumG,
        sumB,
        darkVioletCount,
      });
    }
  }

  return blobs;
}

/**
 * Image-reactive Demo Inference Engine operating on an RGBA buffer.
 * Detects stained WBC nuclei, Platelet clusters, and Erythrocytes (RBCs),
 * returning bounding boxes mapped back into the target processed image coordinates.
 */
export function runPixelInference(
  rgba: Uint8ClampedArray,
  bufWidth: number,
  bufHeight: number,
  outWidth: number,
  outHeight: number
): { detections: CellDetection[]; notes?: string } {
  const totalPixels = bufWidth * bufHeight;
  if (totalPixels === 0) {
    return { detections: [], notes: 'Empty image buffer.' };
  }

  // Estimate brightfield background luminance from high-percentile pixels
  const lumaHist = new Uint32Array(256);
  for (let i = 0; i < rgba.length; i += 4) {
    const luma = clamp(Math.round(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]), 0, 255);
    lumaHist[luma] += 1;
  }

  let acc = 0;
  let bgLuma = 235;
  const targetRank = Math.floor(totalPixels * 0.82);
  for (let b = 0; b < 256; b++) {
    acc += lumaHist[b];
    if (acc >= targetRank) {
      bgLuma = b;
      break;
    }
  }
  bgLuma = clamp(bgLuma, 160, 252);

  const purpleMask = new Uint8Array(totalPixels);
  const rbcMask = new Uint8Array(totalPixels);

  for (let p = 0; p < totalPixels; p++) {
    const i = p * 4;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    const purpleStrength = b - g + (r - g) * 0.35;
    const isPurpleStain =
      luma < bgLuma - 28 &&
      b > g + 12 &&
      (purpleStrength > 22 || luma < bgLuma - 82);

    if (isPurpleStain) {
      purpleMask[p] = 1;
      continue;
    }

    const isSalmonRbc =
      luma < bgLuma - 12 &&
      luma > 75 &&
      r > g + 8 &&
      r > b + 6 &&
      r - g < 95;

    if (isSalmonRbc) {
      rbcMask[p] = 1;
    }
  }

  // Extract purple blobs first (WBC nuclei & platelets)
  const purpleBlobs = extractConnectedComponents(
    purpleMask,
    rgba,
    bufWidth,
    bufHeight,
    Math.max(4, Math.floor(totalPixels * 0.00004))
  );

  // Merge nearby nuclear lobes belonging to the same WBC
  const wbcMinArea = Math.max(24, Math.floor(totalPixels * 0.0018));
  const largeNuclei = purpleBlobs.filter((b) => b.area >= wbcMinArea * 0.38);
  const mergedWbcGroups: BlobStats[] = [];
  const usedLarge = new Set<number>();

  const mergeDist = Math.max(18, Math.round(Math.min(bufWidth, bufHeight) * 0.085));
  for (let i = 0; i < largeNuclei.length; i++) {
    if (usedLarge.has(i)) continue;
    usedLarge.add(i);

    const group: BlobStats = { ...largeNuclei[i] };
    let changed = true;
    while (changed) {
      changed = false;
      const cx = (group.minX + group.maxX) / 2;
      const cy = (group.minY + group.maxY) / 2;
      for (let j = 0; j < largeNuclei.length; j++) {
        if (usedLarge.has(j)) continue;
        const cand = largeNuclei[j];
        const jx = (cand.minX + cand.maxX) / 2;
        const jy = (cand.minY + cand.maxY) / 2;
        if (Math.hypot(cx - jx, cy - jy) <= mergeDist) {
          usedLarge.add(j);
          group.minX = Math.min(group.minX, cand.minX);
          group.minY = Math.min(group.minY, cand.minY);
          group.maxX = Math.max(group.maxX, cand.maxX);
          group.maxY = Math.max(group.maxY, cand.maxY);
          group.area += cand.area;
          group.sumX += cand.sumX;
          group.sumY += cand.sumY;
          group.sumR += cand.sumR;
          group.sumG += cand.sumG;
          group.sumB += cand.sumB;
          group.darkVioletCount += cand.darkVioletCount;
          changed = true;
        }
      }
    }
    if (group.area >= wbcMinArea) {
      mergedWbcGroups.push(group);
    }
  }

  const detections: CellDetection[] = [];
  const wbcRegions: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
  const scaleX = outWidth / bufWidth;
  const scaleY = outHeight / bufHeight;

  let wbcCounter = 1;
  let pltCounter = 1;
  let rbcCounter = 1;

  for (const wbc of mergedWbcGroups) {
    const bw = wbc.maxX - wbc.minX + 1;
    const bh = wbc.maxY - wbc.minY + 1;
    const padX = Math.max(5, Math.round(bw * 0.24));
    const padY = Math.max(5, Math.round(bh * 0.24));
    const x0 = clamp(wbc.minX - padX, 0, bufWidth - 1);
    const y0 = clamp(wbc.minY - padY, 0, bufHeight - 1);
    const x1 = clamp(wbc.maxX + padX, 0, bufWidth - 1);
    const y1 = clamp(wbc.maxY + padY, 0, bufHeight - 1);

    wbcRegions.push({ x0, y0, x1, y1 });

    // Clear RBC mask inside WBC cytoplasm footprint
    for (let y = y0; y <= y1; y++) {
      const rowOffset = y * bufWidth;
      for (let x = x0; x <= x1; x++) {
        rbcMask[rowOffset + x] = 0;
      }
    }

    const { subtype, confidence } = classifyWbcSubtype(
      rgba,
      bufWidth,
      bufHeight,
      x0,
      y0,
      x1,
      y1,
      wbc,
      totalPixels
    );

    const bx = x0 * scaleX;
    const by = y0 * scaleY;
    const bWidth = (x1 - x0 + 1) * scaleX;
    const bHeight = (y1 - y0 + 1) * scaleY;

    detections.push({
      id: `WBC-${String(wbcCounter++).padStart(3, '0')}`,
      cellClass: 'WBC',
      wbcSubtype: subtype,
      confidence: Number(confidence.toFixed(3)),
      bbox: {
        x: Math.round(bx),
        y: Math.round(by),
        width: Math.round(bWidth),
        height: Math.round(bHeight),
      },
      normBbox: {
        x: bx / outWidth,
        y: by / outHeight,
        width: bWidth / outWidth,
        height: bHeight / outHeight,
      },
      areaPx: Math.round(bWidth * bHeight),
    });
  }

  // Remaining purple blobs outside WBC regions -> Platelets
  const plateletCandidates = purpleBlobs.filter((b) => {
    if (b.area >= wbcMinArea) return false;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const insideWbc = wbcRegions.some(
      (r) => cx >= r.x0 && cx <= r.x1 && cy >= r.y0 && cy <= r.y1
    );
    return !insideWbc;
  });

  for (const plt of plateletCandidates) {
    const pad = 2;
    const x0 = clamp(plt.minX - pad, 0, bufWidth - 1);
    const y0 = clamp(plt.minY - pad, 0, bufHeight - 1);
    const x1 = clamp(plt.maxX + pad, 0, bufWidth - 1);
    const y1 = clamp(plt.maxY + pad, 0, bufHeight - 1);

    const bx = x0 * scaleX;
    const by = y0 * scaleY;
    const bWidth = Math.max(8, (x1 - x0 + 1) * scaleX);
    const bHeight = Math.max(8, (y1 - y0 + 1) * scaleY);

    const sizeScore = clamp(0.62 + Math.min(0.28, plt.area / 120), 0.56, 0.92);

    detections.push({
      id: `PLT-${String(pltCounter++).padStart(3, '0')}`,
      cellClass: 'Platelet',
      confidence: Number(sizeScore.toFixed(3)),
      bbox: {
        x: Math.round(bx),
        y: Math.round(by),
        width: Math.round(bWidth),
        height: Math.round(bHeight),
      },
      normBbox: {
        x: bx / outWidth,
        y: by / outHeight,
        width: bWidth / outWidth,
        height: bHeight / outHeight,
      },
      areaPx: Math.round(bWidth * bHeight),
    });

    // Clear RBC mask in tiny platelet region
    for (let y = y0; y <= y1; y++) {
      const rowOffset = y * bufWidth;
      for (let x = x0; x <= x1; x++) {
        rbcMask[rowOffset + x] = 0;
      }
    }
  }

  // Extract RBC blobs
  const minRbcArea = Math.max(30, Math.floor(totalPixels * 0.00032));
  const rawRbcBlobs = extractConnectedComponents(rbcMask, rgba, bufWidth, bufHeight, minRbcArea);

  const areas = rawRbcBlobs.map((b) => b.area).sort((a, b) => a - b);
  const medianRbcArea = areas.length > 0 ? areas[Math.floor(areas.length * 0.45)] : 280;
  const typicalDiam = Math.max(16, Math.round(Math.sqrt((medianRbcArea * 4) / Math.PI)));

  for (const rbc of rawRbcBlobs) {
    const bw = rbc.maxX - rbc.minX + 1;
    const bh = rbc.maxY - rbc.minY + 1;

    // Split touching/clumped RBC regions into grid tiles near typical RBC diameter
    const cols = bw > typicalDiam * 1.65 ? Math.min(4, Math.max(2, Math.round(bw / typicalDiam))) : 1;
    const rows = bh > typicalDiam * 1.65 ? Math.min(4, Math.max(2, Math.round(bh / typicalDiam))) : 1;

    if (cols === 1 && rows === 1) {
      const bx = rbc.minX * scaleX;
      const by = rbc.minY * scaleY;
      const bWidth = bw * scaleX;
      const bHeight = bh * scaleY;
      const aspect = Math.max(bw / bh, bh / bw);
      const fill = rbc.area / (bw * bh);
      const conf = clamp(0.95 - Math.abs(aspect - 1) * 0.16 - Math.abs(fill - 0.72) * 0.25, 0.58, 0.97);

      detections.push({
        id: `RBC-${String(rbcCounter++).padStart(3, '0')}`,
        cellClass: 'RBC',
        confidence: Number(conf.toFixed(3)),
        bbox: {
          x: Math.round(bx),
          y: Math.round(by),
          width: Math.round(bWidth),
          height: Math.round(bHeight),
        },
        normBbox: {
          x: bx / outWidth,
          y: by / outHeight,
          width: bWidth / outWidth,
          height: bHeight / outHeight,
        },
        areaPx: Math.round(bWidth * bHeight),
      });
    } else {
      const cellW = bw / cols;
      const cellH = bh / rows;
      for (let ry = 0; ry < rows; ry++) {
        for (let cx = 0; cx < cols; cx++) {
          const sx0 = Math.floor(rbc.minX + cx * cellW);
          const sy0 = Math.floor(rbc.minY + ry * cellH);
          const sx1 = Math.min(rbc.maxX, Math.ceil(rbc.minX + (cx + 1) * cellW));
          const sy1 = Math.min(rbc.maxY, Math.ceil(rbc.minY + (ry + 1) * cellH));

          // Verify tile actually contains RBC pixels
          let hits = 0;
          let totalTile = 0;
          for (let y = sy0; y <= sy1; y++) {
            for (let x = sx0; x <= sx1; x++) {
              totalTile += 1;
              if (rbcMask[y * bufWidth + x] === 1) hits += 1;
            }
          }
          if (hits / Math.max(1, totalTile) < 0.22) continue;

          const bx = sx0 * scaleX;
          const by = sy0 * scaleY;
          const bWidth = (sx1 - sx0 + 1) * scaleX;
          const bHeight = (sy1 - sy0 + 1) * scaleY;
          const density = hits / Math.max(1, totalTile);
          const conf = clamp(0.54 + density * 0.36, 0.52, 0.89);

          detections.push({
            id: `RBC-${String(rbcCounter++).padStart(3, '0')}`,
            cellClass: 'RBC',
            confidence: Number(conf.toFixed(3)),
            bbox: {
              x: Math.round(bx),
              y: Math.round(by),
              width: Math.round(bWidth),
              height: Math.round(bHeight),
            },
            normBbox: {
              x: bx / outWidth,
              y: by / outHeight,
              width: bWidth / outWidth,
              height: bHeight / outHeight,
            },
            areaPx: Math.round(bWidth * bHeight),
          });
        }
      }
    }
  }

  // Sort: WBCs first, then Platelets, then RBCs by confidence descending
  const classOrder: Record<CellClass, number> = { WBC: 0, Platelet: 1, RBC: 2 };
  detections.sort((a, b) => {
    if (classOrder[a.cellClass] !== classOrder[b.cellClass]) {
      return classOrder[a.cellClass] - classOrder[b.cellClass];
    }
    return b.confidence - a.confidence;
  });

  const notes =
    detections.length === 0
      ? 'Low cellular stain contrast detected in image. Try enabling Contrast Enhancement (CLAHE) or uploading a stained Wright-Giemsa peripheral blood smear.'
      : undefined;

  return { detections, notes };
}

/**
 * Loads an image URL or File into an HTMLImageElement, runs canvas preprocessing,
 * optionally calls the FastAPI YOLOv8 backend if reachable, and falls back transparently
 * to the client-side Demo Inference Engine.
 */
export async function analyzeBloodSmearImage(params: {
  imageSrc: string;
  imageName: string;
  file?: File;
  preprocessing: PreprocessingOptions;
  fastApiBaseUrl?: string;
}): Promise<{
  originalDataUrl: string;
  preprocessedDataUrl: string;
  result: AnalysisResult;
}> {
  const startedAt = performance.now();

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unable to decode image file. Please verify it is a valid JPG or PNG.'));
    el.src = params.imageSrc;
  });

  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  // Original data URL canvas
  const origCanvas = document.createElement('canvas');
  origCanvas.width = srcWidth;
  origCanvas.height = srcHeight;
  const origCtx = origCanvas.getContext('2d');
  if (!origCtx) throw new Error('Canvas 2D context unavailable.');
  origCtx.drawImage(img, 0, 0);
  const originalDataUrl = origCanvas.toDataURL('image/png');

  // Preprocessed canvas at targetSize
  const { width: procWidth, height: procHeight } = computeTargetDimensions(
    srcWidth,
    srcHeight,
    params.preprocessing.targetSize
  );
  const procCanvas = document.createElement('canvas');
  procCanvas.width = procWidth;
  procCanvas.height = procHeight;
  const procCtx = procCanvas.getContext('2d');
  if (!procCtx) throw new Error('Canvas 2D context unavailable.');
  procCtx.drawImage(img, 0, 0, procWidth, procHeight);

  const procImageData = procCtx.getImageData(0, 0, procWidth, procHeight);
  const enhancedRgba = applyImagePreprocessing(
    procImageData.data,
    procWidth,
    procHeight,
    params.preprocessing
  );
  const enhancedImageData = new ImageData(new Uint8ClampedArray(enhancedRgba), procWidth, procHeight);
  procCtx.putImageData(enhancedImageData, 0, 0);
  const preprocessedDataUrl = procCanvas.toDataURL('image/png');

  // Attempt FastAPI backend if configured
  const apiUrl = params.fastApiBaseUrl?.trim();
  if (apiUrl && params.file) {
    try {
      const formData = new FormData();
      formData.append('file', params.file);
      formData.append('target_size', String(params.preprocessing.targetSize));
      formData.append('normalize', String(params.preprocessing.normalize));
      formData.append('contrast_enhancement', String(params.preprocessing.contrastEnhancement));
      formData.append('confidence_threshold', '0.25');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(`${apiUrl.replace(/\/$/, '')}/api/analyze`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (resp.ok) {
        const apiResult = (await resp.json()) as AnalysisResult;
        return {
          originalDataUrl,
          preprocessedDataUrl,
          result: apiResult,
        };
      }
    } catch {
      // Fall back cleanly to Demo Inference Mode when Python backend is offline
    }
  }

  // Downsample preprocessed canvas to 360px max edge for fast Demo Inference segmentation
  const workDim = computeTargetDimensions(procWidth, procHeight, 360);
  const workCanvas = document.createElement('canvas');
  workCanvas.width = workDim.width;
  workCanvas.height = workDim.height;
  const workCtx = workCanvas.getContext('2d');
  if (!workCtx) throw new Error('Canvas 2D context unavailable.');
  workCtx.drawImage(procCanvas, 0, 0, workDim.width, workDim.height);
  const workData = workCtx.getImageData(0, 0, workDim.width, workDim.height);

  const { detections, notes } = runPixelInference(
    workData.data,
    workDim.width,
    workDim.height,
    procWidth,
    procHeight
  );

  const elapsed = Math.max(12, Math.round(performance.now() - startedAt));

  return {
    originalDataUrl,
    preprocessedDataUrl,
    result: {
      imageName: params.imageName,
      imageWidth: srcWidth,
      imageHeight: srcHeight,
      processedWidth: procWidth,
      processedHeight: procHeight,
      inferenceMode: 'demo',
      modelName: 'Demo Inference Mode (Simulated YOLOv8 · Color-Morphology CV)',
      processingTimeMs: elapsed,
      detections,
      preprocessingApplied: params.preprocessing,
      notes,
    },
  };
}
