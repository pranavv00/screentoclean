/**
 * Client-side video export engine for ScreenToClean.
 * 
 * Uses an off-screen <canvas> to composite the styled preview
 * (background, padding, browser frame, video frames) and 
 * MediaRecorder + canvas.captureStream() to encode a .webm file.
 * 
 * Zero server infrastructure required.
 */

import { interpolateZoom, type ZoomKeyframe } from '@/lib/autoZoom';

interface VideoExportOptions {
  /** The <video> element containing the source footage */
  videoElement: HTMLVideoElement;
  /** Optional custom duration (useful for WebM blobs with Infinity duration) */
  duration?: number;
  /** The preview DOM node (#screenshot-preview) for measuring layout */
  previewNode: HTMLElement;
  /** FPS for the output recording */
  fps?: number;
  /** Progress callback (0-100) */
  onProgress?: (progress: number) => void;
  /** Background CSS value (gradient string or solid color) */
  background: string;
  /** Background type */
  backgroundType: string;
  /** Padding in pixels */
  padding: number;
  /** Border radius in pixels */
  rounded: number;
  /** Shadow blur in pixels */
  shadow: number;
  /** Whether to render the mac browser frame */
  browserFrame: string;
  /** Device mockup frame type */
  deviceMockup?: string;
  /** Animation style to render */
  animationStyle?: string;
  /** Aspect ratio of the canvas */
  aspectRatio?: string;
  /** Auto zoom keyframes */
  autoZoomKeyframes?: ZoomKeyframe[];
}

/**
 * Parse a CSS linear-gradient string into a CanvasGradient.
 */
function applyGradientToCanvas(
  ctx: CanvasRenderingContext2D,
  gradientStr: string,
  w: number,
  h: number
): CanvasGradient | string {
  // Try to parse "linear-gradient(135deg, #845EC2 0%, #D65DB1 50%, #FF9671 100%)"
  const match = gradientStr.match(/linear-gradient\(([^)]+)\)/);
  if (!match) return gradientStr;

  const parts = match[1].split(',').map(s => s.trim());
  
  // Parse angle
  let angle = 135;
  let colorStartIndex = 0;
  if (parts[0].endsWith('deg')) {
    angle = parseFloat(parts[0]);
    colorStartIndex = 1;
  } else if (parts[0] === 'to right') {
    angle = 90;
    colorStartIndex = 1;
  } else if (parts[0] === 'to top') {
    angle = 0;
    colorStartIndex = 1;
  } else if (parts[0] === 'to bottom') {
    angle = 180;
    colorStartIndex = 1;
  }

  // Calculate gradient start/end points from angle
  const rad = (angle - 90) * (Math.PI / 180);
  const halfW = w / 2;
  const halfH = h / 2;
  const length = Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad));
  const halfLength = length / 2;
  
  const x0 = halfW - halfLength * Math.cos(rad);
  const y0 = halfH - halfLength * Math.sin(rad);
  const x1 = halfW + halfLength * Math.cos(rad);
  const y1 = halfH + halfLength * Math.sin(rad);

  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);

  // Parse color stops
  const colorParts = parts.slice(colorStartIndex);
  colorParts.forEach(part => {
    const colorMatch = part.match(/^(.+?)\s+([\d.]+%?)$/);
    if (colorMatch) {
      const color = colorMatch[1].trim();
      const stop = parseFloat(colorMatch[2]) / 100;
      gradient.addColorStop(Math.max(0, Math.min(1, stop)), color);
    }
  });

  return gradient;
}

/**
 * Draw a single composed frame onto the off-screen canvas.
 */
/**
 * Helper to draw a rounded rectangle.
 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Draws an image or video onto a destination rectangle while preserving its aspect ratio (object-fit: cover or contain).
 */
function drawImageWithFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLVideoElement,
  fit: 'cover' | 'contain',
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const imgW = img instanceof HTMLImageElement ? img.naturalWidth : img.videoWidth;
  const imgH = img instanceof HTMLImageElement ? img.naturalHeight : img.videoHeight;

  if (!imgW || !imgH) {
    // Fallback if dimensions are not loaded yet
    try {
      ctx.drawImage(img, dx, dy, dw, dh);
    } catch {}
    return;
  }

  const imgRatio = imgW / imgH;
  const destRatio = dw / dh;

  let sx = 0, sy = 0, sw = imgW, sh = imgH;
  let targetX = dx, targetY = dy, targetW = dw, targetH = dh;

  if (fit === 'cover') {
    if (imgRatio > destRatio) {
      // Crop left and right sides
      sw = imgH * destRatio;
      sx = (imgW - sw) / 2;
    } else {
      // Crop top and bottom sides
      sh = imgW / destRatio;
      sy = (imgH - sh) / 2;
    }
    try {
      ctx.drawImage(img, sx, sy, sw, sh, targetX, targetY, targetW, targetH);
    } catch {}
  } else {
    // contain
    if (imgRatio > destRatio) {
      // Fit to width, center vertically
      targetH = dw / imgRatio;
      targetY = dy + (dh - targetH) / 2;
    } else {
      // Fit to height, center horizontally
      targetW = dh * imgRatio;
      targetX = dx + (dw - targetW) / 2;
    }
    try {
      ctx.drawImage(img, targetX, targetY, targetW, targetH);
    } catch {}
  }
}

/**
 * Draw a single composed frame onto the off-screen canvas.
 */
function drawFrame(
  ctx: CanvasRenderingContext2D,
  offCanvas: HTMLCanvasElement,
  mediaEl: HTMLVideoElement | HTMLImageElement,
  opts: VideoExportOptions | Omit<VideoExportOptions, 'videoElement' | 'duration' | 'fps' | 'onProgress'>,
  scale: number,
  time: number,
  overrideZoom?: { centerX: number; centerY: number; scale: number }
) {
  const { 
    padding, rounded, shadow, background, backgroundType, 
    browserFrame, deviceMockup = 'none', animationStyle = 'none',
    aspectRatio = 'auto'
  } = opts as VideoExportOptions;
  const cw = offCanvas.width;
  const ch = offCanvas.height;

  // 1) Clear
  ctx.clearRect(0, 0, cw, ch);

  // 2) Draw background
  if (backgroundType === 'transparent') {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cw, ch);
  } else if (background.startsWith('linear-gradient')) {
    const grad = applyGradientToCanvas(ctx, background, cw, ch);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
  } else {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, cw, ch);
  }

  // Save context state
  ctx.save();

  // 4) Calculate content area (inside padding)
  const pad = padding * scale;
  const contentX = pad;
  const contentY = pad;
  const contentW = cw - pad * 2;
  const contentH = ch - pad * 2;

  // 3) Apply animation translations/rotations
  if (animationStyle === 'float') {
    const progress = time / 6; // 6s cycle
    // Simulate 3D float
  } else if (opts.autoZoomKeyframes && opts.autoZoomKeyframes.length > 0) {
    const zoom = overrideZoom || interpolateZoom(opts.autoZoomKeyframes, time);
    if (zoom.scale > 1.01) {
      const cx = contentX + contentW / 2;
      const cy = contentY + contentH / 2;
      const txPercent = -(zoom.centerX - 0.5) * (zoom.scale - 1);
      const tyPercent = -(zoom.centerY - 0.5) * (zoom.scale - 1);
      
      ctx.translate(cx, cy);
      ctx.scale(zoom.scale, zoom.scale);
      ctx.translate(txPercent * contentW, tyPercent * contentH);
      ctx.translate(-cx, -cy);
    }
  }

  // 5) Render mockups or normal video
  if (deviceMockup === 'iphone') {
    // iPhone aspect ratio is ~9/19
    const phoneAspectRatio = 9 / 19;
    let phoneW = contentW;
    let phoneH = contentH;
    
    if (contentW / contentH > phoneAspectRatio) {
      phoneH = contentH;
      phoneW = phoneH * phoneAspectRatio;
    } else {
      phoneW = contentW;
      phoneH = phoneW / phoneAspectRatio;
    }

    const phoneX = contentX + (contentW - phoneW) / 2;
    const phoneY = contentY + (contentH - phoneH) / 2;
    const bezel = 10 * scale;
    const r = 36 * scale;

    // shadow
    if (shadow > 0) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = shadow * scale;
      ctx.shadowOffsetY = 15 * scale;
      ctx.fillStyle = '#080808';
      drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, r);
      ctx.fill();
      ctx.restore();
    }

    // bezel
    ctx.fillStyle = '#16161a';
    drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, r);
    ctx.fill();

    // Screen clip
    const screenX = phoneX + bezel;
    const screenY = phoneY + bezel;
    const screenW = phoneW - bezel * 2;
    const screenH = phoneH - bezel * 2;
    const screenR = 28 * scale;

    ctx.save();
    drawRoundedRect(ctx, screenX, screenY, screenW, screenH, screenR);
    ctx.clip();
    try {
      drawImageWithFit(ctx, mediaEl, 'cover', screenX, screenY, screenW, screenH);
    } catch {}
    ctx.restore();

    // Notch
    ctx.fillStyle = '#000000';
    const islandW = phoneW * 0.3;
    const islandH = 12 * scale;
    const islandX = phoneX + (phoneW - islandW) / 2;
    const islandY = phoneY + bezel + 4 * scale;
    drawRoundedRect(ctx, islandX, islandY, islandW, islandH, 5 * scale);
    ctx.fill();

    // Home indicator
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    const indW = phoneW * 0.35;
    const indH = 3 * scale;
    const indX = phoneX + (phoneW - indW) / 2;
    const indY = phoneY + phoneH - bezel - 6 * scale;
    drawRoundedRect(ctx, indX, indY, indW, indH, 1.5 * scale);
    ctx.fill();

  } else if (deviceMockup === 'ipad') {
    const ipadAspectRatio = 3 / 4;
    let phoneW = contentW;
    let phoneH = contentH;
    
    if (contentW / contentH > ipadAspectRatio) {
      phoneH = contentH;
      phoneW = phoneH * ipadAspectRatio;
    } else {
      phoneW = contentW;
      phoneH = phoneW / ipadAspectRatio;
    }

    const phoneX = contentX + (contentW - phoneW) / 2;
    const phoneY = contentY + (contentH - phoneH) / 2;
    const bezel = 18 * scale;
    const r = 20 * scale;

    // shadow
    if (shadow > 0) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = shadow * scale;
      ctx.shadowOffsetY = 15 * scale;
      ctx.fillStyle = '#080808';
      drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, r);
      ctx.fill();
      ctx.restore();
    }

    // bezel
    ctx.fillStyle = '#1e1e24';
    drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, r);
    ctx.fill();

    // Screen
    const screenX = phoneX + bezel;
    const screenY = phoneY + bezel;
    const screenW = phoneW - bezel * 2;
    const screenH = phoneH - bezel * 2;
    const screenR = 8 * scale;

    ctx.save();
    drawRoundedRect(ctx, screenX, screenY, screenW, screenH, screenR);
    ctx.clip();
    try {
      drawImageWithFit(ctx, mediaEl, 'cover', screenX, screenY, screenW, screenH);
    } catch {}
    ctx.restore();

    // Camera dot
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(phoneX + phoneW / 2, phoneY + bezel / 2, 2 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Home indicator
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    const indW = phoneW * 0.25;
    const indH = 2 * scale;
    const indX = phoneX + (phoneW - indW) / 2;
    const indY = phoneY + phoneH - bezel - 5 * scale;
    drawRoundedRect(ctx, indX, indY, indW, indH, 1 * scale);
    ctx.fill();

  } else if (deviceMockup === 'two-iphones') {
    // Sizing for two overlapping iPhones inside contentW/H
    const phoneAspectRatio = 9 / 19;
    let phoneW = contentW;
    let phoneH = contentH;
    
    if (contentW / contentH > phoneAspectRatio) {
      phoneH = contentH;
      phoneW = phoneH * phoneAspectRatio;
    } else {
      phoneW = contentW;
      phoneH = phoneW / phoneAspectRatio;
    }

    const subPhoneW = phoneW * 0.75;
    const subPhoneH = phoneH * 0.75;
    const centerX = contentX + (contentW - subPhoneW) / 2;
    const centerY = contentY + (contentH - subPhoneH) / 2;

    // Back phone (Left)
    const backX = centerX - subPhoneW * 0.25;
    const backY = centerY + subPhoneH * 0.08;

    // Front phone (Right)
    const frontX = centerX + subPhoneW * 0.25;
    const frontY = centerY - subPhoneH * 0.08;

    const drawSubPhone = (x: number, y: number, w: number, h: number, isFront: boolean) => {
      const bezel = 8 * scale;
      const r = 26 * scale;

      // Shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = (isFront ? shadow : shadow / 2) * scale;
      ctx.shadowOffsetY = 10 * scale;
      ctx.fillStyle = '#080808';
      drawRoundedRect(ctx, x, y, w, h, r);
      ctx.fill();
      ctx.restore();

      // bezel
      ctx.fillStyle = '#16161a';
      drawRoundedRect(ctx, x, y, w, h, r);
      ctx.fill();

      // Screen
      const screenX = x + bezel;
      const screenY = y + bezel;
      const screenW = w - bezel * 2;
      const screenH = h - bezel * 2;
      const screenR = 20 * scale;

      ctx.save();
      drawRoundedRect(ctx, screenX, screenY, screenW, screenH, screenR);
      ctx.clip();
      try {
        drawImageWithFit(ctx, mediaEl, 'cover', screenX, screenY, screenW, screenH);
      } catch {}
      ctx.restore();

      // Notch
      ctx.fillStyle = '#000000';
      const islandW = w * 0.3;
      const islandH = 8 * scale;
      const islandX = x + (w - islandW) / 2;
      const islandY = y + bezel + 3 * scale;
      drawRoundedRect(ctx, islandX, islandY, islandW, islandH, 4 * scale);
      ctx.fill();

      // Home indicator
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      const indW = w * 0.35;
      const indH = 2 * scale;
      const indX = x + (w - indW) / 2;
      const indY = y + h - bezel - 5 * scale;
      drawRoundedRect(ctx, indX, indY, indW, indH, 1 * scale);
      ctx.fill();
    };

    // Draw back phone with lower opacity
    ctx.save();
    ctx.globalAlpha = 0.75;
    drawSubPhone(backX, backY, subPhoneW, subPhoneH, false);
    ctx.restore();

    // Draw front phone
    drawSubPhone(frontX, frontY, subPhoneW, subPhoneH, true);

  } else {
    // Normal video rendering (browser frame none or mac/windows/arc)
    let frameHeaderHeight = 0;
    if (browserFrame === 'mac') frameHeaderHeight = 32 * scale;
    if (browserFrame === 'windows') frameHeaderHeight = 32 * scale;
    if (browserFrame === 'arc') frameHeaderHeight = 40 * scale;

    // Draw solid background behind browser frame content
    ctx.save();
    const r = rounded * scale;
    drawRoundedRect(ctx, contentX, contentY, contentW, contentH, r);
    if (shadow > 0) {
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = shadow * scale;
      ctx.shadowOffsetY = 20 * scale;
    }
    ctx.fillStyle = '#1a1a1a';
    ctx.fill();
    ctx.restore();

    // Clip to rounded rect
    ctx.save();
    drawRoundedRect(ctx, contentX, contentY, contentW, contentH, r);
    ctx.clip();

    // Browser frame
    if (browserFrame === 'mac') {
      const hh = frameHeaderHeight;
      ctx.fillStyle = '#2d2d2d';
      ctx.fillRect(contentX, contentY, contentW, hh);

      // traffic dots
      const dotY = contentY + hh / 2;
      const dotR = 6 * scale;
      const dotStartX = contentX + 16 * scale;
      
      const colors = ['#ff5f56', '#ffbd2e', '#27c93f'];
      colors.forEach((color, i) => {
        ctx.beginPath();
        ctx.arc(dotStartX + (i * 20 * scale), dotY, dotR, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    } else if (browserFrame === 'windows') {
      const hh = frameHeaderHeight;
      ctx.fillStyle = '#1c1c1c'; // Dark theme windows
      ctx.fillRect(contentX, contentY, contentW, hh);

      const btnW = 30 * scale;
      const btnH = hh;
      const rightX = contentX + contentW;

      // Minimize
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1 * scale;
      ctx.beginPath();
      ctx.moveTo(rightX - btnW * 3 + 10 * scale, contentY + hh / 2);
      ctx.lineTo(rightX - btnW * 2 - 10 * scale, contentY + hh / 2);
      ctx.stroke();

      // Maximize
      ctx.strokeRect(rightX - btnW * 2 + 10 * scale, contentY + hh / 2 - 5 * scale, 10 * scale, 10 * scale);

      // Close
      ctx.beginPath();
      ctx.moveTo(rightX - btnW + 10 * scale, contentY + hh / 2 - 5 * scale);
      ctx.lineTo(rightX - 10 * scale, contentY + hh / 2 + 5 * scale);
      ctx.moveTo(rightX - btnW + 10 * scale, contentY + hh / 2 + 5 * scale);
      ctx.lineTo(rightX - 10 * scale, contentY + hh / 2 - 5 * scale);
      ctx.stroke();
    } else if (browserFrame === 'arc') {
      const hh = frameHeaderHeight;
      ctx.fillStyle = 'rgba(26, 26, 26, 0.8)';
      ctx.fillRect(contentX, contentY, contentW, hh);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.beginPath();
      ctx.moveTo(contentX, contentY + hh);
      ctx.lineTo(contentX + contentW, contentY + hh);
      ctx.stroke();

      // Sidebar toggle dots
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.arc(contentX + 16 * scale, contentY + hh / 2, 4 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(contentX + 28 * scale, contentY + hh / 2, 4 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Search bar
      const searchW = Math.min(200 * scale, contentW * 0.5);
      const searchH = 24 * scale;
      const searchX = contentX + (contentW - searchW) / 2;
      const searchY = contentY + (hh - searchH) / 2;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      drawRoundedRect(ctx, searchX, searchY, searchW, searchH, 6 * scale);
      ctx.fill();
      ctx.stroke();

      // Lock icon / text line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.beginPath();
      ctx.arc(searchX + 12 * scale, searchY + searchH / 2, 3 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      drawRoundedRect(ctx, searchX + 22 * scale, searchY + searchH / 2 - 2 * scale, 60 * scale, 4 * scale, 2 * scale);
      ctx.fill();
    }
    
    if (browserFrame !== 'none') {
      // separator
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(contentX, contentY + frameHeaderHeight - 1 * scale, contentW, 1 * scale);
    }

    // Draw image/video with correct fit to prevent distortion
    const videoY = contentY + frameHeaderHeight;
    const videoH = contentH - frameHeaderHeight;
    const fit = aspectRatio !== 'auto' ? 'cover' : 'contain';
    try {
      drawImageWithFit(ctx, mediaEl, fit, contentX, videoY, contentW, videoH);
    } catch {}

    ctx.restore();
  }

  // Restore transform state
  ctx.restore();
}

/**
 * Export a styled image as a data URL.
 */
export async function exportImageAsDataUrl(
  imageElement: HTMLImageElement,
  opts: Omit<VideoExportOptions, 'videoElement' | 'duration' | 'fps' | 'onProgress'>,
  format: 'png' | 'jpeg' | 'webp' = 'png'
): Promise<string> {
  const scale = 2; // retina quality
  const previewRect = opts.previewNode.getBoundingClientRect();
  const canvasW = Math.round(previewRect.width * scale);
  const canvasH = Math.round(previewRect.height * scale);

  const offCanvas = document.createElement('canvas');
  offCanvas.width = canvasW;
  offCanvas.height = canvasH;
  const ctx = offCanvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D context');

  // Draw the frame once at time = 0
  drawFrame(ctx, offCanvas, imageElement, opts, scale, 0);

  return offCanvas.toDataURL(`image/${format}`, format === 'jpeg' || format === 'webp' ? 0.95 : undefined);
}

/**
 * Export a styled video as a .webm file.
 * Returns a Blob of the recorded video.
 */
/**
 * Detect the best supported video mime type for MediaRecorder on the current browser.
 */
function getSupportedMimeType(): string {
  if (typeof window === 'undefined') return '';
  const types = [
    'video/mp4;codecs=h264',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/quicktime'
  ];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

/**
 * Export a styled video as a .webm or .mp4 file.
 * Returns a Blob of the recorded video.
 */
export async function exportVideoAsWebm(opts: VideoExportOptions): Promise<Blob> {
  const { videoElement, fps = 30, onProgress } = opts;

  return new Promise((resolve, reject) => {
    // Save original loop state and disable looping during export to prevent infinite loops
    const originalLoop = videoElement.loop;
    videoElement.loop = false;

    // Ensure the video is at the start
    videoElement.currentTime = 0;
    videoElement.muted = true;

    const scale = 2; // 2x for retina quality
    
    // Calculate canvas size from preview layout
    const previewRect = opts.previewNode.getBoundingClientRect();
    const canvasW = Math.round(previewRect.width * scale);
    const canvasH = Math.round(previewRect.height * scale);

    // Create off-screen canvas
    const offCanvas = document.createElement('canvas');
    offCanvas.width = canvasW;
    offCanvas.height = canvasH;
    const ctx = offCanvas.getContext('2d');
    if (!ctx) {
      videoElement.loop = originalLoop;
      return reject(new Error('Could not get 2D context'));
    }

    // Setup MediaRecorder with best supported mimeType
    const stream = offCanvas.captureStream(fps);
    const mimeType = getSupportedMimeType();
    
    let mediaRecorder: MediaRecorder;
    try {
      mediaRecorder = new MediaRecorder(stream, {
        mimeType: mimeType || undefined,
        videoBitsPerSecond: 8_000_000, // 8 Mbps for quality
      });
    } catch (err) {
      videoElement.loop = originalLoop;
      return reject(err);
    }

    const chunks: Blob[] = [];
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      videoElement.loop = originalLoop;
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      resolve(blob);
    };

    mediaRecorder.onerror = (e) => {
      videoElement.loop = originalLoop;
      reject(new Error('MediaRecorder error'));
    };

    // Start recording
    mediaRecorder.start();

    // Use provided duration or fallback to videoElement.duration. Handle Infinity.
    let duration = opts.duration && isFinite(opts.duration) 
      ? opts.duration 
      : videoElement.duration;
    
    // If duration is still Infinity (e.g. MediaRecorder blob), estimate it from the blob size or wait for ended.
    if (!isFinite(duration)) {
      duration = 60 * 60; // Just use a large number, videoElement.ended will catch it.
    }

    let animationId: number;
    let prevTime = 0;
    let smoothedZoom = { centerX: 0.5, centerY: 0.5, scale: 1.0 };
    let isFirstFrame = true;
    
    const renderLoop = () => {
      const currentTime = videoElement.currentTime;
      // If we provided a valid duration, stop when we pass it. Otherwise rely on ended.
      if (videoElement.ended || (isFinite(opts.duration || videoElement.duration) && currentTime >= duration)) {
        // Done
        mediaRecorder.stop();
        cancelAnimationFrame(animationId);
        onProgress?.(100);
        return;
      }

      // Smooth breathing zoom — match editor's gentle EMA factor
      if (opts.autoZoomKeyframes && opts.autoZoomKeyframes.length > 0) {
        const targetZoom = interpolateZoom(opts.autoZoomKeyframes, currentTime);
        if (isFirstFrame) {
          smoothedZoom = { ...targetZoom };
          isFirstFrame = false;
        } else {
          const dt = Math.max(0.001, Math.min(currentTime - prevTime, 0.1));
          // Gentle breathing factor (1.8 ≈ ~550ms settle time) — matches editor preview
          const breathFactor = 1 - Math.exp(-1.8 * dt);

          // Dead-zone: skip tiny updates to prevent micro-jittering
          const dCx = Math.abs(targetZoom.centerX - smoothedZoom.centerX);
          const dCy = Math.abs(targetZoom.centerY - smoothedZoom.centerY);
          const dScale = Math.abs(targetZoom.scale - smoothedZoom.scale);
          const shouldUpdate = dCx > 0.02 || dCy > 0.02 || dScale > 0.005;

          if (shouldUpdate) {
            smoothedZoom.centerX += (targetZoom.centerX - smoothedZoom.centerX) * breathFactor;
            smoothedZoom.centerY += (targetZoom.centerY - smoothedZoom.centerY) * breathFactor;
            smoothedZoom.scale += (targetZoom.scale - smoothedZoom.scale) * breathFactor;
          }
        }
      }
      prevTime = currentTime;

      // Draw current frame
      drawFrame(ctx, offCanvas, videoElement, opts, scale, currentTime, opts.autoZoomKeyframes ? smoothedZoom : undefined);

      // Report progress (only accurate if duration is finite and not artificially 3600)
      if (duration !== 3600) {
        const progress = Math.min(99, Math.round((videoElement.currentTime / duration) * 100));
        onProgress?.(progress);
      } else {
        // Pseudo progress
        onProgress?.(Math.min(99, Math.floor(videoElement.currentTime * 5)));
      }

      animationId = requestAnimationFrame(renderLoop);
    };

    // When video is seeked to start, begin playback and recording
    videoElement.onseeked = () => {
      videoElement.play().then(() => {
        animationId = requestAnimationFrame(renderLoop);
      }).catch((err) => {
        videoElement.loop = originalLoop;
        reject(err);
      });
    };

    // Trigger the seek
    videoElement.currentTime = 0;
    
    // Fallback if onseeked doesn't fire (already at 0)
    setTimeout(() => {
      if (mediaRecorder.state === 'recording' && !animationId) {
        videoElement.play().then(() => {
          animationId = requestAnimationFrame(renderLoop);
        }).catch((err) => {
          videoElement.loop = originalLoop;
          reject(err);
        });
      }
    }, 100);
  });
}
