/**
 * Auto-Zoom Engine for ScreenToClean.
 *
 * Detects motion/activity regions in video frames by comparing
 * consecutive frames, then generates smooth zoom keyframes
 * that follow the action.
 *
 * Two modes:
 * 1. Motion-detection based (for uploaded videos)
 * 2. Cursor-keyframe based (for in-app screen recordings)
 */

export interface ZoomKeyframe {
  time: number; // seconds
  centerX: number; // 0-1 normalized
  centerY: number; // 0-1 normalized
  scale: number; // 1.0 = no zoom, 2.0 = 2x zoom
}

interface MotionRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  intensity: number;
}

/**
 * Analyze a video and generate auto-zoom keyframes based on motion detection.
 * Samples frames at the given interval, diffs consecutive frames,
 * and finds the bounding box of changed pixels.
 */
export async function generateMotionZoomKeyframes(
  videoElement: HTMLVideoElement,
  options: {
    signal?: AbortSignal;
    sampleIntervalMs?: number;
    zoomLevel?: number;
    smoothing?: number;
    onProgress?: (progress: number) => void;
  } = {},
): Promise<ZoomKeyframe[]> {
  const {
    sampleIntervalMs = 300,
    zoomLevel = 1.2,
    smoothing = 0.9, // Higher = smoother cursor following
  } = options;

  const duration = videoElement.duration;
  if (!duration || !isFinite(duration)) return [];

  const w = videoElement.videoWidth;
  const h = videoElement.videoHeight;

  // Use a small analysis canvas (downscaled for performance)
  const analysisScale = 0.25;
  const aw = Math.round(w * analysisScale);
  const ah = Math.round(h * analysisScale);

  const canvas = document.createElement("canvas");
  canvas.width = aw;
  canvas.height = ah;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  const keyframes: ZoomKeyframe[] = [];
  let prevData: Uint8ClampedArray | null = null;

  let currentZoomTarget = { cx: 0.5, cy: 0.5, scale: 1.0 };
  let idleTime = 0;

  // Velocity clamping: max movement per sample (15% of frame)
  const MAX_VELOCITY = 0.15;

  // Sample frames sequentially
  const totalSamples = Math.floor(duration / (sampleIntervalMs / 1000));
  let sampleIndex = 0;

  for (let t = 0; t < duration; t += sampleIntervalMs / 1000) {
    // Seek to time
    options.signal?.throwIfAborted();
    await seekTo(videoElement, t, options.signal);

    // Draw current frame
    ctx.drawImage(videoElement, 0, 0, aw, ah);
    const currentData = ctx.getImageData(0, 0, aw, ah).data;

    if (prevData) {
      // Detect densest motion cluster (cursor-biased)
      const region = detectMotionRegion(prevData, currentData, aw, ah);

      if (region && region.intensity > 0.005) {
        // Map analysis coordinates back to normalized 0-1
        let cx = (region.x + region.w / 2) / aw;
        let cy = (region.y + region.h / 2) / ah;

        // Velocity clamping — prevent jumps from large screen transitions
        const dx = cx - currentZoomTarget.cx;
        const dy = cy - currentZoomTarget.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > MAX_VELOCITY) {
          const clampRatio = MAX_VELOCITY / dist;
          cx = currentZoomTarget.cx + dx * clampRatio;
          cy = currentZoomTarget.cy + dy * clampRatio;
        }

        // Scale zoom based on region size (smaller region = slightly more zoom)
        const regionArea = (region.w * region.h) / (aw * ah);
        const adaptiveZoom =
          regionArea < 0.1 ? zoomLevel : regionArea < 0.3 ? 1.0 + (zoomLevel - 1.0) * 0.5 : 1.0;

        // Cap maximum zoom to keep margins visible
        const clampedZoom = Math.min(adaptiveZoom, 1.1);

        currentZoomTarget = { cx, cy, scale: Math.max(1, clampedZoom) };
        idleTime = 0;
      } else {
        idleTime += sampleIntervalMs / 1000;
        if (idleTime > 1.5) {
          // No significant motion for 1.5 seconds — zoom out to full view
          currentZoomTarget = { cx: 0.5, cy: 0.5, scale: 1.0 };
        }
      }

      keyframes.push({
        time: t,
        centerX: currentZoomTarget.cx,
        centerY: currentZoomTarget.cy,
        scale: currentZoomTarget.scale,
      });
    }

    prevData = new Uint8ClampedArray(currentData);
    sampleIndex++;
    options.onProgress?.(Math.round((sampleIndex / totalSamples) * 100));
  }

  // Smooth the keyframes to avoid jarring jumps
  return smoothKeyframes(keyframes, smoothing);
}

/**
 * Generate zoom keyframes from cursor position data
 * (for in-app screen recordings that tracked the cursor).
 */
export function generateCursorZoomKeyframes(
  cursorData: { time: number; x: number; y: number }[],
  options: {
    zoomLevel?: number;
    smoothing?: number;
    sampleIntervalMs?: number;
  } = {},
): ZoomKeyframe[] {
  const { zoomLevel = 1.2, smoothing = 0.85, sampleIntervalMs = 500 } = options;

  if (cursorData.length === 0) return [];

  // Downsample cursor data to reduce noise
  const sampled: ZoomKeyframe[] = [];
  let lastSampleTime = -Infinity;

  for (const point of cursorData) {
    if (point.time - lastSampleTime >= sampleIntervalMs / 1000) {
      sampled.push({
        time: point.time,
        centerX: Math.max(0.1, Math.min(0.9, point.x)),
        centerY: Math.max(0.1, Math.min(0.9, point.y)),
        scale: Math.min(zoomLevel, 1.1),
      });
      lastSampleTime = point.time;
    }
  }

  return smoothKeyframes(sampled, smoothing);
}

/**
 * Interpolate zoom keyframes at a given time.
 * Returns the interpolated zoom state for smooth animation.
 */
export function interpolateZoom(
  keyframes: ZoomKeyframe[],
  time: number,
): { centerX: number; centerY: number; scale: number } {
  if (keyframes.length === 0) {
    return { centerX: 0.5, centerY: 0.5, scale: 1 };
  }

  let left = 0;
  let right = keyframes.length - 1;
  if (time <= keyframes[left].time) return keyframes[left];
  if (time >= keyframes[right].time) return keyframes[right];
  while (right - left > 1) {
    const mid = (left + right) >>> 1;
    if (keyframes[mid].time <= time) left = mid;
    else right = mid;
  }
  const before = keyframes[left];
  const after = keyframes[right];

  // Smooth interpolation using sine ease-in-out for organic breathing feel
  const t = (time - before.time) / (after.time - before.time);
  const ease = -(Math.cos(Math.PI * t) - 1) / 2;

  return {
    centerX: before.centerX + (after.centerX - before.centerX) * ease,
    centerY: before.centerY + (after.centerY - before.centerY) * ease,
    scale: before.scale + (after.scale - before.scale) * ease,
  };
}

/**
 * Convert zoom state to a CSS transform string for the video element.
 */
export function zoomToTransform(zoom: { centerX: number; centerY: number; scale: number }): string {
  if (zoom.scale <= 1.01) return "none";

  // Calculate translation to center the zoom on the focal point
  const tx = -(zoom.centerX - 0.5) * 100 * (zoom.scale - 1);
  const ty = -(zoom.centerY - 0.5) * 100 * (zoom.scale - 1);

  return `scale(${zoom.scale.toFixed(3)}) translate(${tx.toFixed(1)}%, ${ty.toFixed(1)}%)`;
}

// ── Internal helpers ──────────────────────────────

function seekTo(video: HTMLVideoElement, time: number, signal?: AbortSignal): Promise<void> {
  if (Math.abs(video.currentTime - time) < 0.05) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const events = new AbortController();
    const options = { signal: events.signal };
    const timer = setTimeout(fail, 5000);
    function cleanup() {
      clearTimeout(timer);
      events.abort();
    }
    function fail() {
      cleanup();
      reject(new Error("Motion analysis interrupted"));
    }
    video.addEventListener(
      "seeked",
      () => {
        cleanup();
        resolve();
      },
      options,
    );
    video.addEventListener("error", fail, options);
    signal?.addEventListener("abort", fail, options);
    video.currentTime = time;
  });
}

/**
 * Detect the densest motion cluster in a frame diff using grid-based analysis.
 * Instead of returning the bounding box of ALL changed pixels (which catches
 * page transitions, loading spinners, etc.), this finds the grid cell with
 * the highest concentration of changed pixels — typically where the cursor is.
 */
function detectMotionRegion(
  prev: Uint8ClampedArray,
  curr: Uint8ClampedArray,
  w: number,
  h: number,
): MotionRegion | null {
  const GRID_COLS = 8;
  const GRID_ROWS = 8;
  const cellW = w / GRID_COLS;
  const cellH = h / GRID_ROWS;
  const threshold = 30; // Per-channel difference threshold
  const totalPixels = w * h;

  // Count changed pixels per grid cell + weighted centroid accumulators
  const gridCounts = new Float64Array(GRID_COLS * GRID_ROWS);
  const gridSumX = new Float64Array(GRID_COLS * GRID_ROWS);
  const gridSumY = new Float64Array(GRID_COLS * GRID_ROWS);
  let totalChanged = 0;

  for (let i = 0; i < prev.length; i += 4) {
    const dr = Math.abs(prev[i] - curr[i]);
    const dg = Math.abs(prev[i + 1] - curr[i + 1]);
    const db = Math.abs(prev[i + 2] - curr[i + 2]);

    if (dr + dg + db > threshold * 3) {
      const pixelIdx = i / 4;
      const x = pixelIdx % w;
      const y = Math.floor(pixelIdx / w);

      const col = Math.min(Math.floor(x / cellW), GRID_COLS - 1);
      const row = Math.min(Math.floor(y / cellH), GRID_ROWS - 1);
      const cellIdx = row * GRID_COLS + col;

      gridCounts[cellIdx]++;
      gridSumX[cellIdx] += x;
      gridSumY[cellIdx] += y;
      totalChanged++;
    }
  }

  if (totalChanged === 0) return null;

  // Find the cell with the highest density of changed pixels
  let peakIdx = 0;
  let peakCount = 0;
  for (let i = 0; i < gridCounts.length; i++) {
    if (gridCounts[i] > peakCount) {
      peakCount = gridCounts[i];
      peakIdx = i;
    }
  }

  // Compute a refined centroid using the peak cell + its 3×3 neighborhood
  const peakRow = Math.floor(peakIdx / GRID_COLS);
  const peakCol = peakIdx % GRID_COLS;
  let neighborSumX = 0;
  let neighborSumY = 0;
  let neighborCount = 0;

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = peakRow + dr;
      const c = peakCol + dc;
      if (r >= 0 && r < GRID_ROWS && c >= 0 && c < GRID_COLS) {
        const idx = r * GRID_COLS + c;
        if (gridCounts[idx] > 0) {
          neighborSumX += gridSumX[idx];
          neighborSumY += gridSumY[idx];
          neighborCount += gridCounts[idx];
        }
      }
    }
  }

  if (neighborCount === 0) return null;

  const cx = neighborSumX / neighborCount;
  const cy = neighborSumY / neighborCount;

  // Estimate region size from the neighborhood spread
  const regionW = cellW * 3;
  const regionH = cellH * 3;

  return {
    x: cx - regionW / 2,
    y: cy - regionH / 2,
    w: regionW,
    h: regionH,
    intensity: totalChanged / totalPixels,
  };
}

function smoothKeyframes(keyframes: ZoomKeyframe[], factor: number): ZoomKeyframe[] {
  if (keyframes.length <= 2) return keyframes;

  const smoothed: ZoomKeyframe[] = [keyframes[0]];

  for (let i = 1; i < keyframes.length - 1; i++) {
    const prev = smoothed[smoothed.length - 1];
    const curr = keyframes[i];

    smoothed.push({
      time: curr.time,
      centerX: prev.centerX + (curr.centerX - prev.centerX) * (1 - factor),
      centerY: prev.centerY + (curr.centerY - prev.centerY) * (1 - factor),
      scale: prev.scale + (curr.scale - prev.scale) * (1 - factor),
    });
  }

  smoothed.push(keyframes[keyframes.length - 1]);
  return smoothed;
}
