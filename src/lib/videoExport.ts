import { outputSize } from "./imageAdjustments";
import { captionsOf, keptSegments, nextPlayable, outputDuration, speedOf, toOutput, toSource, zoomAt, type Clip } from "./clip";
import { drawCaptions } from "./captions";
import { buildPalette, frameDelay, gifFrame, gifHeader, GIF_TRAILER, indexPixels } from "./gif";
import type { ZoomKeyframe } from "./autoZoom";

import type {
  AspectRatio,
  BackgroundType,
  Border,
  BrowserFrame,
  DeviceBezel,
  DeviceMockup,
  ExportFormat,
  Headline,
  ShadowStyle,
  CardTransform,
  Logo,
  Tilt,
  Watermark,
} from "@/store/useEditorStore";
import {
  DEVICE_ASPECT,
  FRAME_FONT,
  WATERMARK_FONT,
  WATERMARK_MARGIN,
  bezelColors,
  drawnDevice,
  fitAspect,
  headlineFont,
  type layoutHeadline,
  frameColors,
  frameKind,
  hasShadow,
  isTilted,
  logoBox,
  projectCardPoint,
  shadowColor,
} from "./composition";

interface Composition {
  includeAudio: boolean;
  clip: Clip;
  width: number;
  height: number;
  frameWidth: number;
  frameHeight: number;
  background: string;
  backgroundType: BackgroundType;
  padding: number;
  rounded: number;
  shadow: number;
  browserFrame: BrowserFrame;
  deviceMockup: DeviceMockup;
  aspectRatio: AspectRatio;
  autoZoomKeyframes?: ZoomKeyframe[];
  watermark: Watermark | null;
  border: Border;
  shadowStyle: ShadowStyle;
  transform: CardTransform;
  tilt: Tilt;
  logo: Logo | null;
  /** Decoded `logo.src`. */
  logoImage?: HTMLImageElement;
  backgroundBlur: number;
  /** Decoded image for backgroundType "image". */
  backgroundImage?: HTMLImageElement;
  frameTitle: string;
  deviceBezel: DeviceBezel;
  headline: Headline | null;
  /** The headline wrapped in preview px by the same function the preview renders. */
  headlineLayout: ReturnType<typeof layoutHeadline>;
}

/**
 * Parse a CSS linear-gradient string into a CanvasGradient.
 */
function applyGradientToCanvas(
  ctx: CanvasRenderingContext2D,
  gradientStr: string,
  w: number,
  h: number,
): CanvasGradient | string {
  // Try to parse "linear-gradient(135deg, #845EC2 0%, #D65DB1 50%, #FF9671 100%)"
  const match = gradientStr.match(/linear-gradient\(([^)]+)\)/);
  if (!match) return gradientStr;

  const parts = match[1].split(",").map((s) => s.trim());

  // Parse angle
  let angle = 135;
  let colorStartIndex = 0;
  if (parts[0].endsWith("deg")) {
    angle = parseFloat(parts[0]);
    colorStartIndex = 1;
  } else if (parts[0] === "to right") {
    angle = 90;
    colorStartIndex = 1;
  } else if (parts[0] === "to top") {
    angle = 0;
    colorStartIndex = 1;
  } else if (parts[0] === "to bottom") {
    angle = 180;
    colorStartIndex = 1;
  }

  // Calculate gradient start/end points from angle
  const rad = (angle - 90) * (Math.PI / 180);
  const halfW = w / 2;
  const halfH = h / 2;
  const length = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad));
  const halfLength = length / 2;

  const x0 = halfW - halfLength * Math.cos(rad);
  const y0 = halfH - halfLength * Math.sin(rad);
  const x1 = halfW + halfLength * Math.cos(rad);
  const y1 = halfH + halfLength * Math.sin(rad);

  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);

  // Parse color stops
  const colorParts = parts.slice(colorStartIndex);
  colorParts.forEach((part) => {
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
 * Helper to draw a rounded rectangle.
 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  if (w <= 0 || h <= 0) throw new Error("Reduce padding or enlarge the canvas before exporting.");
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Draws an image or video onto a destination rectangle while preserving its aspect ratio (object-fit: cover or contain).
 */
function drawImageWithFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLVideoElement,
  fit: "cover" | "contain",
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const imgW = img instanceof HTMLImageElement ? img.naturalWidth : img.videoWidth;
  const imgH = img instanceof HTMLImageElement ? img.naturalHeight : img.videoHeight;

  if (!imgW || !imgH) throw new Error("Media is still loading. Try again in a moment.");
  if (dh <= 0 || dw <= 0) throw new Error("Reduce padding or enlarge the canvas before exporting.");

  const imgRatio = imgW / imgH;
  const destRatio = dw / dh;

  let sx = 0,
    sy = 0,
    sw = imgW,
    sh = imgH;
  let targetX = dx,
    targetY = dy,
    targetW = dw,
    targetH = dh;

  if (fit === "cover") {
    if (imgRatio > destRatio) {
      // Crop left and right sides
      sw = imgH * destRatio;
      sx = (imgW - sw) / 2;
    } else {
      // Crop top and bottom sides
      sh = imgW / destRatio;
      sy = (imgH - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, targetX, targetY, targetW, targetH);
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
    ctx.drawImage(img, targetX, targetY, targetW, targetH);
  }
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  offCanvas: HTMLCanvasElement,
  mediaEl: HTMLVideoElement | HTMLImageElement,
  opts: Composition,
  scale: number,
  time: number,
) {
  drawScene(ctx, offCanvas, mediaEl, opts, scale, time);
  const { logo, logoImage } = opts;
  if (logo && logoImage) {
    const box = logoBox(logo, offCanvas, scale);
    ctx.save();
    ctx.globalAlpha = logo.opacity;
    ctx.drawImage(logoImage, box.x, box.y, box.width, box.height);
    ctx.restore();
  }
  const { headline, headlineLayout } = opts;
  if (headline && headlineLayout) {
    const pad = opts.padding * scale;
    const top = headline.position === "top" ? pad : offCanvas.height - pad - headlineLayout.height * scale;
    ctx.save();
    ctx.fillStyle = headline.color;
    ctx.textBaseline = "middle";
    ctx.textAlign = headline.align;
    const x = headline.align === "left" ? pad : offCanvas.width / 2;
    for (const line of headlineLayout.lines) {
      ctx.font = headlineFont(line.weight, line.size * scale);
      ctx.fillText(line.text, x, top + (line.y + line.height / 2) * scale);
    }
    ctx.restore();
  }
  const { watermark } = opts;
  if (!watermark?.text.trim()) return;
  const m = WATERMARK_MARGIN * scale;
  const { width: cw, height: ch } = offCanvas;
  const [vertical, horizontal] = watermark.position;
  ctx.save();
  ctx.font = `600 ${watermark.size * scale}px ${WATERMARK_FONT}`;
  ctx.fillStyle = watermark.color;
  ctx.textBaseline = vertical === "t" ? "top" : "bottom";
  ctx.textAlign = horizontal === "l" ? "left" : horizontal === "r" ? "right" : "center";
  const x = horizontal === "l" ? m : horizontal === "r" ? cw - m : cw / 2;
  ctx.fillText(watermark.text, x, vertical === "t" ? m : ch - m);
  ctx.restore();
}

/** Stroke an inset border of `width` inside the current rounded rect path. */
function strokeInset(ctx: CanvasRenderingContext2D, border: Border, scale: number) {
  if (border.width <= 0) return;
  ctx.save();
  ctx.clip();
  ctx.lineWidth = border.width * scale * 2;
  ctx.strokeStyle = border.color;
  ctx.stroke();
  ctx.restore();
}

/** Canvas equivalent of CSS `text-overflow: ellipsis`: cut at a character so the text plus "…" fits. */
function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length && ctx.measureText(chars.join("") + "…").width > maxWidth) chars.pop();
  return chars.join("") + "…";
}

/**
 * Draw a single composed frame (without overlays) onto the off-screen canvas.
 */
function drawScene(
  ctx: CanvasRenderingContext2D,
  offCanvas: HTMLCanvasElement,
  mediaEl: HTMLVideoElement | HTMLImageElement,
  opts: Composition,
  scale: number,
  time: number,
  withBackground = true,
) {
  const {
    padding,
    rounded,
    shadow,
    background,
    backgroundType,
    deviceMockup = "none",
    aspectRatio = "auto",
    border,
    shadowStyle,
  } = opts;
  const browserFrame = frameKind(opts.browserFrame);
  const palette = frameColors(opts.browserFrame);
  const cw = offCanvas.width;
  const ch = offCanvas.height;

  // 1) Clear
  ctx.clearRect(0, 0, cw, ch);

  // 2) Draw background
  if (!withBackground) {
    // Card-only layer for the tilt warp.
  } else if (backgroundType === "image" && opts.backgroundImage) {
    const blur = opts.backgroundBlur * scale;
    ctx.save();
    if (blur > 0) ctx.filter = `blur(${blur}px)`;
    drawImageWithFit(ctx, opts.backgroundImage, "cover", -2 * blur, -2 * blur, cw + 4 * blur, ch + 4 * blur);
    ctx.restore();
  } else if (backgroundType === "transparent") {
    if (mediaEl instanceof HTMLVideoElement) {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, cw, ch);
    }
  } else if (background.startsWith("linear-gradient")) {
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
  const auto = aspectRatio === "auto" && deviceMockup === "none";
  // The headline band comes out of the canvas on its side; the card centres in what is left, as in the preview.
  const band = opts.headline && opts.headlineLayout ? opts.headlineLayout.band * scale : 0;
  const bandTop = opts.headline?.position === "top" ? band : 0;
  const contentW = auto ? opts.frameWidth * scale : cw - pad * 2;
  const contentH = auto ? opts.frameHeight * scale : ch - pad * 2 - band;
  const contentX = (cw - contentW) / 2;
  const contentY = bandTop + (ch - band - contentH) / 2;
  const colors = bezelColors(opts.deviceBezel);
  const device = drawnDevice(deviceMockup);

  if (deviceMockup === "none" && isTilted(opts.tilt)) {
    drawTiltedCard(ctx, offCanvas, mediaEl, opts, scale, time, {
      x: contentX,
      y: contentY,
      width: contentW,
      height: contentH,
    });
    ctx.restore();
    return;
  }

  if (deviceMockup === "none") {
    // Same matrix as the preview's CSS `translate rotate scale` about the card centre.
    const { scale: k, rotate, x, y } = opts.transform;
    ctx.translate(contentX + contentW / 2 + (x / 100) * cw, contentY + contentH / 2 + (y / 100) * ch);
    ctx.rotate((rotate * Math.PI) / 180);
    ctx.scale(k, k);
    ctx.translate(-(contentX + contentW / 2), -(contentY + contentH / 2));
  }

  const zoom = zoomAt(opts.clip, opts.autoZoomKeyframes, time);
  if (zoom) {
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
  if (device) {
    const { width: u, height: deviceH } = fitAspect(contentW, contentH, device.aspect);
    const x0 = contentX + (contentW - u) / 2;
    const y0 = contentY + (contentH - deviceH) / 2;
    const rect = (part: { x: number; y: number; w: number; h: number; r: number }) =>
      drawRoundedRect(ctx, x0 + part.x * u, y0 + part.y * u, part.w * u, part.h * u, part.r * u);
    for (const part of device.parts) {
      ctx.save();
      if (part.fill === "body" && hasShadow(shadow, shadowStyle)) {
        ctx.shadowColor = shadowColor(shadowStyle);
        ctx.shadowBlur = shadow * scale;
        ctx.shadowOffsetY = shadowStyle.offsetY * scale;
      }
      ctx.fillStyle = colors[part.fill];
      rect(part);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    rect(device.screen);
    ctx.fillStyle = "#000";
    ctx.fill();
    ctx.clip();
    const s = device.screen;
    drawImageWithFit(ctx, mediaEl, "cover", x0 + s.x * u, y0 + s.y * u, s.w * u, s.h * u);
    ctx.restore();
    for (const part of device.over) {
      ctx.fillStyle = colors[part.fill];
      rect(part);
      ctx.fill();
    }
  } else if (deviceMockup === "iphone") {
    const { width: phoneW, height: phoneH } = fitAspect(contentW, contentH, DEVICE_ASPECT.iphone);

    const phoneX = contentX + (contentW - phoneW) / 2;
    const phoneY = contentY + (contentH - phoneH) / 2;
    const bezel = 10 * scale;
    const r = 36 * scale;

    // shadow
    if (hasShadow(shadow, shadowStyle)) {
      ctx.save();
      ctx.shadowColor = shadowColor(shadowStyle);
      ctx.shadowBlur = shadow * scale;
      ctx.shadowOffsetY = shadowStyle.offsetY * scale;
      ctx.fillStyle = "#080808";
      drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, r);
      ctx.fill();
      ctx.restore();
    }

    // bezel
    ctx.fillStyle = colors.body;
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
    drawImageWithFit(ctx, mediaEl, "cover", screenX, screenY, screenW, screenH);
    ctx.restore();

    // Notch
    ctx.fillStyle = "#000000";
    const islandW = phoneW * 0.3;
    const islandH = 12 * scale;
    const islandX = phoneX + (phoneW - islandW) / 2;
    const islandY = phoneY + bezel + 4 * scale;
    drawRoundedRect(ctx, islandX, islandY, islandW, islandH, 5 * scale);
    ctx.fill();

    // Home indicator
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    const indW = phoneW * 0.35;
    const indH = 3 * scale;
    const indX = phoneX + (phoneW - indW) / 2;
    const indY = phoneY + phoneH - bezel - 6 * scale;
    drawRoundedRect(ctx, indX, indY, indW, indH, 1.5 * scale);
    ctx.fill();
  } else if (deviceMockup === "ipad") {
    const { width: phoneW, height: phoneH } = fitAspect(contentW, contentH, DEVICE_ASPECT.ipad);

    const phoneX = contentX + (contentW - phoneW) / 2;
    const phoneY = contentY + (contentH - phoneH) / 2;
    const bezel = 18 * scale;
    const r = 20 * scale;

    // shadow
    if (hasShadow(shadow, shadowStyle)) {
      ctx.save();
      ctx.shadowColor = shadowColor(shadowStyle);
      ctx.shadowBlur = shadow * scale;
      ctx.shadowOffsetY = shadowStyle.offsetY * scale;
      ctx.fillStyle = "#080808";
      drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, r);
      ctx.fill();
      ctx.restore();
    }

    // bezel
    ctx.fillStyle = colors.body;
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
    drawImageWithFit(ctx, mediaEl, "cover", screenX, screenY, screenW, screenH);
    ctx.restore();

    // Camera dot
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.arc(phoneX + phoneW / 2, phoneY + bezel / 2, 2 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Home indicator
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    const indW = phoneW * 0.25;
    const indH = 2 * scale;
    const indX = phoneX + (phoneW - indW) / 2;
    const indY = phoneY + phoneH - bezel - 5 * scale;
    drawRoundedRect(ctx, indX, indY, indW, indH, 1 * scale);
    ctx.fill();
  } else if (deviceMockup === "two-iphones") {
    const phoneHeight = contentH * 0.9;
    const phoneWidth = (phoneHeight * 9) / 19;
    const drawSubPhone = (g: CanvasRenderingContext2D, isFront: boolean) => {
      const factor = isFront ? 1 : 0.88;
      const w = phoneWidth * factor;
      const h = phoneHeight * factor;
      const x = contentX + (contentW - w) / 2 + phoneWidth * (isFront ? 0.55 : -0.55);
      const y = contentY + (contentH - h) / 2 + phoneHeight * (isFront ? -0.04 : 0.04);
      const bezel = 8 * scale * factor;
      const r = 36 * scale * factor;

      // Shadow
      g.save();
      if (hasShadow(shadow, shadowStyle)) {
        g.shadowColor = shadowColor(shadowStyle);
        g.shadowBlur = (isFront ? shadow : shadow / 2) * scale * factor;
        g.shadowOffsetY = (isFront ? 1 : 0.5) * shadowStyle.offsetY * scale * factor;
      }
      g.fillStyle = "#080808";
      drawRoundedRect(g, x, y, w, h, r);
      g.fill();
      g.restore();

      // bezel
      g.fillStyle = colors.body;
      drawRoundedRect(g, x, y, w, h, r);
      g.fill();

      // Screen
      const screenX = x + bezel;
      const screenY = y + bezel;
      const screenW = w - bezel * 2;
      const screenH = h - bezel * 2;
      const screenR = r - bezel;

      g.save();
      drawRoundedRect(g, screenX, screenY, screenW, screenH, screenR);
      g.clip();
      drawImageWithFit(g, mediaEl, "cover", screenX, screenY, screenW, screenH);
      g.restore();

      // Notch
      g.fillStyle = "#000000";
      const islandW = screenW * 0.35;
      const islandH = 16 * scale * factor;
      const islandX = x + (w - islandW) / 2;
      const islandY = y + bezel;
      drawRoundedRect(g, islandX, islandY, islandW, islandH, 4 * scale);
      g.fill();

      // Home indicator
      g.fillStyle = "rgba(255,255,255,0.4)";
      const indW = w * 0.35;
      const indH = 2 * scale;
      const indX = x + (w - indW) / 2;
      const indY = y + h - bezel - 5 * scale;
      drawRoundedRect(g, indX, indY, indW, indH, 1 * scale);
      g.fill();
    };

    // The preview fades the back phone as one group (CSS opacity), so flatten it before applying the alpha.
    const back = surface(cw, ch);
    back.ctx.setTransform(ctx.getTransform());
    drawSubPhone(back.ctx, false);
    ctx.save();
    ctx.resetTransform();
    ctx.globalAlpha = 0.8;
    ctx.drawImage(back.canvas, 0, 0);
    ctx.restore();

    drawSubPhone(ctx, true);
  } else {
    // Normal video rendering (browser frame none or mac/windows/arc)
    let frameHeaderHeight = 0;
    if (browserFrame === "mac") frameHeaderHeight = 32 * scale;
    if (browserFrame === "windows") frameHeaderHeight = 32 * scale;
    if (browserFrame === "arc") frameHeaderHeight = 40 * scale;

    const r = rounded * scale;
    if (hasShadow(shadow, shadowStyle)) {
      // Canvas shadows ignore the current transform; CSS box-shadow rotates and scales with the card.
      const { scale: k, rotate } = opts.transform;
      const angle = (rotate * Math.PI) / 180;
      const offset = shadowStyle.offsetY * scale * k;
      ctx.shadowColor = shadowColor(shadowStyle);
      ctx.shadowBlur = shadow * scale * k;
      ctx.shadowOffsetX = -Math.sin(angle) * offset;
      ctx.shadowOffsetY = Math.cos(angle) * offset;
    }
    if (auto && browserFrame === "none" && mediaEl instanceof HTMLImageElement) {
      // Apply the shadow to the alpha of the rounded image.
      const layer = document.createElement("canvas");
      layer.width = contentW;
      layer.height = contentH;
      const surface = layer.getContext("2d");
      if (!surface) throw new Error("Canvas unavailable. Try a smaller output scale.");
      drawRoundedRect(surface, 0, 0, contentW, contentH, r);
      surface.clip();
      drawImageWithFit(surface, mediaEl, "contain", 0, 0, contentW, contentH);
      drawRoundedRect(surface, 0, 0, contentW, contentH, r);
      strokeInset(surface, border, scale);
      ctx.drawImage(layer, contentX, contentY);
      ctx.restore();
      return;
    }
    drawRoundedRect(ctx, contentX, contentY, contentW, contentH, r);
    ctx.fillStyle = "#1a1a1a";
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Clip to rounded rect
    ctx.save();
    drawRoundedRect(ctx, contentX, contentY, contentW, contentH, r);
    ctx.clip();

    // Browser frame
    if (browserFrame === "mac") {
      const hh = frameHeaderHeight;
      ctx.fillStyle = palette.bar;
      ctx.fillRect(contentX, contentY, contentW, hh);

      // traffic dots
      const dotY = contentY + hh / 2;
      const dotR = 6 * scale;
      const dotStartX = contentX + 16 * scale;

      const colors = ["#ff5f56", "#ffbd2e", "#27c93f"];
      colors.forEach((color, i) => {
        ctx.beginPath();
        ctx.arc(dotStartX + i * 20 * scale, dotY, dotR, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    } else if (browserFrame === "windows") {
      const hh = frameHeaderHeight;
      ctx.fillStyle = palette.bar;
      ctx.fillRect(contentX, contentY, contentW, hh);

      const btnW = 30 * scale;
      const rightX = contentX + contentW;

      // Minimize
      ctx.strokeStyle = palette.icon;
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
    } else if (browserFrame === "arc") {
      const hh = frameHeaderHeight;
      ctx.fillStyle = "rgba(26, 26, 26, 0.8)";
      ctx.fillRect(contentX, contentY, contentW, hh);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.beginPath();
      ctx.moveTo(contentX, contentY + hh);
      ctx.lineTo(contentX + contentW, contentY + hh);
      ctx.stroke();

      // Sidebar toggle dots
      ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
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
      ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      drawRoundedRect(ctx, searchX, searchY, searchW, searchH, 6 * scale);
      ctx.fill();
      ctx.stroke();

      // Lock icon / text line
      ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
      ctx.beginPath();
      ctx.arc(searchX + 12 * scale, searchY + searchH / 2, 3 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
      drawRoundedRect(
        ctx,
        searchX + 22 * scale,
        searchY + searchH / 2 - 2 * scale,
        60 * scale,
        4 * scale,
        2 * scale,
      );
      ctx.fill();
    }

    if (browserFrame !== "none") {
      // separator
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.fillRect(contentX, contentY + frameHeaderHeight - 1 * scale, contentW, 1 * scale);
      if (opts.frameTitle.trim() && browserFrame !== "arc") {
        ctx.save();
        ctx.font = `500 ${12 * scale}px ${FRAME_FONT}`;
        ctx.fillStyle = palette.text;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          ellipsize(ctx, opts.frameTitle, contentW * 0.5),
          contentX + contentW / 2,
          contentY + frameHeaderHeight / 2,
        );
        ctx.restore();
      }
    }

    // Draw image/video with correct fit to prevent distortion
    const videoY = contentY + frameHeaderHeight;
    const videoH = contentH - frameHeaderHeight;
    const fit = aspectRatio !== "auto" ? "cover" : "contain";
    drawImageWithFit(ctx, mediaEl, fit, contentX, videoY, contentW, videoH);
    drawRoundedRect(ctx, contentX, contentY, contentW, contentH, r);
    strokeInset(ctx, border, scale);

    ctx.restore();
  }

  // Restore transform state
  ctx.restore();
}

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable. Try a smaller output scale.");
  return { canvas, ctx };
}

/**
 * Draw the card flat on a layer, warp the layer through projectCardPoint with a triangle mesh, then draw the
 * warped card with a screen-space shadow, as the preview's drop-shadow on the untransformed wrapper does.
 */
function drawTiltedCard(
  ctx: CanvasRenderingContext2D,
  offCanvas: HTMLCanvasElement,
  mediaEl: HTMLVideoElement | HTMLImageElement,
  opts: Composition,
  scale: number,
  time: number,
  card: { x: number; y: number; width: number; height: number },
) {
  const { width: cw, height: ch } = offCanvas;
  // A zoomed card spills past the canvas before the tilt pulls it back in, so the flat layer must hold the whole
  // zoomed card, not just the canvas: the same matrix drawScene applies, p -> c + s * (p - c + t).
  const zoom = zoomAt(opts.clip, opts.autoZoomKeyframes, time);
  const k = zoom && zoom.scale > 1.01 ? zoom.scale : 1;
  const zoomed = (p: number, start: number, size: number, center: number) =>
    start + size / 2 + k * (p - start - size / 2 - (center - 0.5) * (k - 1) * size);
  const source =
    k > 1 && zoom
      ? {
          x: zoomed(card.x, card.x, card.width, zoom.centerX),
          y: zoomed(card.y, card.y, card.height, zoom.centerY),
          width: card.width * k,
          height: card.height * k,
        }
      : card;
  const x0 = Math.floor(source.x) - 1;
  const y0 = Math.floor(source.y) - 1;
  const x1 = Math.ceil(source.x + source.width) + 1;
  const y1 = Math.ceil(source.y + source.height) + 1;
  // The flat layer spans the canvas and the zoomed card; (ox, oy) is where scene (0, 0) sits on it.
  const ox = Math.max(0, -x0);
  const oy = Math.max(0, -y0);
  const flat = surface(Math.max(cw, x1) + ox, Math.max(ch, y1) + oy);
  flat.ctx.translate(ox, oy);
  drawScene(
    flat.ctx,
    offCanvas,
    mediaEl,
    {
      ...opts,
      tilt: { ...opts.tilt, x: 0, y: 0 },
      transform: { scale: 1, rotate: 0, x: 0, y: 0 },
      shadow: 0,
      shadowStyle: { ...opts.shadowStyle, offsetY: 0 },
    },
    scale,
    time,
    false,
  );
  const n = Math.min(64, Math.max(24, Math.ceil(Math.max(x1 - x0, y1 - y0) / 32)));
  const point = (i: number, j: number) => {
    const sx = x0 + ((x1 - x0) * i) / n;
    const sy = y0 + ((y1 - y0) * j) / n;
    return { s: [sx, sy], d: projectCardPoint(sx, sy, card, offCanvas, opts.transform, opts.tilt, scale) };
  };
  const grid = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => point(i, j)));
  const warp = (layer: HTMLCanvasElement) => {
    const warped = surface(cw, ch);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const [p00, p10, p01, p11] = [grid[j][i], grid[j][i + 1], grid[j + 1][i], grid[j + 1][i + 1]];
        const sx = Math.max(-ox, Math.floor(p00.s[0]) - 2);
        const sy = Math.max(-oy, Math.floor(p00.s[1]) - 2);
        const sw = Math.min(layer.width - ox, Math.ceil(p11.s[0]) + 2) - sx;
        const sh = Math.min(layer.height - oy, Math.ceil(p11.s[1]) + 2) - sy;
        for (const triangle of [
          [p00, p10, p11],
          [p00, p11, p01],
        ]) {
          warpTriangle(warped.ctx, layer, triangle, [sx, sy, sw, sh], ox, oy);
        }
      }
    }
    return warped;
  };
  // A video card is opaque, so the overlapping mesh triangles redraw identical pixels. An image may be translucent,
  // where overlaps would blend twice and darken the seams: warp it as two opaque layers instead.
  const warped = mediaEl instanceof HTMLImageElement ? warpTranslucent(flat.canvas, warp) : warp(flat.canvas);
  ctx.save();
  if (hasShadow(opts.shadow, opts.shadowStyle)) {
    ctx.shadowColor = shadowColor(opts.shadowStyle);
    ctx.shadowBlur = opts.shadow * scale;
    ctx.shadowOffsetY = opts.shadowStyle.offsetY * scale;
  }
  ctx.drawImage(warped.canvas, 0, 0);
  ctx.restore();
}

/**
 * Warp a translucent layer without double-blending where mesh triangles overlap: warp its premultiplied colour over
 * black and its alpha as grey, both opaque so an overlap only redraws the same pixel, then divide colour by alpha.
 */
function warpTranslucent(
  layer: HTMLCanvasElement,
  warp: (layer: HTMLCanvasElement) => { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D },
) {
  const opaque = (paint: (ctx: CanvasRenderingContext2D) => void) => {
    const result = surface(layer.width, layer.height);
    paint(result.ctx);
    result.ctx.globalCompositeOperation = "destination-over";
    result.ctx.fillStyle = "#000";
    result.ctx.fillRect(0, 0, layer.width, layer.height);
    return warp(result.canvas);
  };
  const color = opaque((ctx) => ctx.drawImage(layer, 0, 0));
  const alpha = opaque((ctx) => {
    ctx.drawImage(layer, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, layer.width, layer.height);
  });
  const { width, height } = color.canvas;
  const image = color.ctx.getImageData(0, 0, width, height);
  const coverage = alpha.ctx.getImageData(0, 0, width, height).data;
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    // Both layers share the mesh's edge coverage in their own alpha channel; grey carries the card's alpha.
    const a = coverage[i];
    px[i + 3] = Math.round((a * px[i + 3]) / 255);
    if (!a) continue;
    for (let c = 0; c < 3; c++) px[i + c] = Math.min(255, Math.round((px[i + c] * 255) / a));
  }
  color.ctx.putImageData(image, 0, 0);
  return color;
}

/** Affine-map one source triangle onto its projected triangle, clipped 0.5px wider to hide mesh seams. */
function warpTriangle(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  triangle: { s: number[]; d: number[] }[],
  [sx, sy, sw, sh]: number[],
  ox: number,
  oy: number,
) {
  const [{ s: s0, d: d0 }, { s: s1, d: d1 }, { s: s2, d: d2 }] = triangle;
  const [u1x, u1y, u2x, u2y] = [s1[0] - s0[0], s1[1] - s0[1], s2[0] - s0[0], s2[1] - s0[1]];
  const [v1x, v1y, v2x, v2y] = [d1[0] - d0[0], d1[1] - d0[1], d2[0] - d0[0], d2[1] - d0[1]];
  const det = u1x * u2y - u2x * u1y;
  if (!det) return;
  const a = (v1x * u2y - v2x * u1y) / det;
  const b = (v1y * u2y - v2y * u1y) / det;
  const c = (v2x * u1x - v1x * u2x) / det;
  const d = (v2y * u1x - v1y * u2x) / det;
  const e = d0[0] - a * s0[0] - c * s0[1];
  const f = d0[1] - b * s0[0] - d * s0[1];
  const mx = (d0[0] + d1[0] + d2[0]) / 3;
  const my = (d0[1] + d1[1] + d2[1]) / 3;
  ctx.save();
  ctx.beginPath();
  for (const [x, y] of [d0, d1, d2]) {
    const length = Math.hypot(x - mx, y - my) || 1;
    ctx.lineTo(x + (x - mx) / length, y + (y - my) / length);
  }
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(image, sx + ox, sy + oy, sw, sh, sx, sy, sw, sh);
  ctx.restore();
}

function createSurface(opts: Composition, scale: number) {
  const canvas = document.createElement("canvas");
  const size = outputSize(opts.aspectRatio);
  canvas.width = size?.width ?? opts.width * scale;
  canvas.height = size?.height ?? opts.height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx || !canvas.width || !canvas.height)
    throw new Error("Canvas unavailable. Try a smaller output scale.");
  return { canvas, ctx };
}

export async function exportImage(
  image: HTMLImageElement,
  opts: Composition,
  format: ExportFormat,
  scale: number,
  quality: number,
): Promise<Blob> {
  await image.decode();
  const { canvas, ctx } = createSurface(opts, scale);
  drawFrame(ctx, canvas, image, opts, canvas.width / opts.width, 0);
  if (format === "jpeg") {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const type = "image/" + format;
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob?.size) reject(new Error("Encoding failed. Try a smaller output scale."));
        else if (blob.type !== type)
          reject(new Error("This format is unavailable in your browser. Choose PNG."));
        else resolve(blob);
      },
      type,
      quality,
    );
  });
}

export async function exportVideo(
  src: string,
  opts: Composition,
  signal: AbortSignal,
  onProgress: (progress: number) => void,
): Promise<Blob> {
  const scale = 2;
  const { canvas: offCanvas, ctx } = createSurface(opts, scale);
  const types = [
    "video/mp4;codecs=h264",
    "video/mp4",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  const mimeType = types.find((type) => window.MediaRecorder?.isTypeSupported?.(type));
  if (!mimeType || !offCanvas.captureStream)
    throw new Error("This browser cannot encode MP4 or WebM. Try another browser.");
  const videoElement = document.createElement("video");
  videoElement.muted = true;
  videoElement.playsInline = true;
  videoElement.defaultPlaybackRate = speedOf(opts.clip);
  const stream = offCanvas.captureStream(30);
  let audio: AudioContext | undefined;
  let mediaRecorder: MediaRecorder | undefined;
  let animationId = 0;
  const events = new AbortController();
  try {
    if (opts.includeAudio) {
      audio = new AudioContext();
      await audio.resume();
      signal.throwIfAborted();
      if (audio.state !== "running")
        throw new Error("Audio unavailable. Mute or allow audio playback and retry.");
      const destination = audio.createMediaStreamDestination();
      audio.createMediaElementSource(videoElement).connect(destination);
      videoElement.muted = false;
      stream.addTrack(destination.stream.getAudioTracks()[0]);
    }
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 8_000_000,
    });
    mediaRecorder = recorder;
    return await new Promise<Blob>((resolve, reject) => {
      const chunks: Blob[] = [];
      let complete = false;
      let kept = keptSegments(opts.clip, Infinity);
      let jumping = false;
      function finish() {
        complete = true;
        videoElement.pause();
        if (recorder.state === "recording") recorder.stop();
      }
      // Skip a cut with the recorder paused, so the seek adds no time and the audio skips with the picture.
      function jump(to: number) {
        jumping = true;
        recorder.pause();
        videoElement.pause();
        videoElement.addEventListener(
          "seeked",
          () => {
            drawFrame(ctx, offCanvas, videoElement, opts, scale, to);
            drawCaptions(ctx, captionsOf(opts.clip), to);
            videoElement
              .play()
              .then(() => {
                if (events.signal.aborted) return;
                jumping = false;
                recorder.resume();
                animationId = requestAnimationFrame(renderLoop);
              })
              .catch(reject);
          },
          { once: true, signal: events.signal },
        );
        videoElement.currentTime = to;
      }
      const renderLoop = () => {
        if (jumping) return;
        const currentTime = videoElement.currentTime;
        const next = videoElement.ended ? null : nextPlayable(kept, currentTime);
        if (next === null) return finish();
        if (next > currentTime) return jump(next);
        try {
          drawFrame(ctx, offCanvas, videoElement, opts, scale, currentTime);
          drawCaptions(ctx, captionsOf(opts.clip), currentTime);
          const total = outputDuration(opts.clip, videoElement.duration);
          if (Number.isFinite(total) && total > 0) {
            onProgress(
              Math.min(99, Math.floor((100 * toOutput(opts.clip, videoElement.duration, currentTime)) / total)),
            );
          }
          animationId = requestAnimationFrame(renderLoop);
        } catch (error) {
          reject(error);
        }
      };

      signal.addEventListener("abort", () => reject(signal.reason), {
        signal: events.signal,
      });
      document.addEventListener(
        "visibilitychange",
        () => {
          if (document.hidden) reject(new Error("Export interrupted. Keep this tab in view and try again."));
        },
        { signal: events.signal },
      );
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => reject(new Error("Video encoding failed. Try a smaller canvas."));
      recorder.onstop = () => {
        const type = (chunks[0]?.type || recorder.mimeType).split(";")[0];
        if (!complete || !chunks.length || !["video/mp4", "video/webm"].includes(type)) {
          reject(new Error("Incomplete recording. Try a smaller canvas or another browser."));
          return;
        }
        resolve(new Blob(chunks, { type }));
      };
      videoElement.onerror = () => reject(new Error("Cannot read this video. Check the file and its codec."));
      videoElement.onended = finish;
      // A detached video can report data before drawImage sees its first frame, which recorded the empty card as
      // the opening frames. Start recording only once a frame has been presented.
      const play = () =>
        videoElement
          .play()
          .then(() => {
            let started = false;
            const begin = () => {
              if (started || events.signal.aborted) return;
              started = true;
              recorder.start();
              renderLoop();
            };
            const presented = "requestVideoFrameCallback" in videoElement;
            if (presented) videoElement.requestVideoFrameCallback(begin);
            setTimeout(begin, presented ? 500 : 0);
          })
          .catch(reject);
      // Wait for decoded frame data, not just metadata: drawing earlier records the empty card as frame zero.
      videoElement.addEventListener(
        "loadeddata",
        () => {
          kept = keptSegments(opts.clip, Number.isFinite(videoElement.duration) ? videoElement.duration : Infinity);
          const first = kept[0]?.from ?? opts.clip.start;
          if (!first) return void play();
          videoElement.addEventListener("seeked", play, {
            once: true,
            signal: events.signal,
          });
          videoElement.currentTime = first;
        },
        { once: true, signal: events.signal },
      );
      videoElement.src = src;
      videoElement.load();
    });
  } finally {
    events.abort();
    void audio?.close();
    cancelAnimationFrame(animationId);
    videoElement.onended = null;
    videoElement.onerror = null;
    videoElement.pause();
    videoElement.removeAttribute("src");
    videoElement.load();
    if (mediaRecorder?.state === "recording") mediaRecorder.stop();
    for (const track of stream.getTracks()) track.stop();
  }
}

export type GifSettings = { fps: 10 | 15 | 20; maxWidth: 480 | 640 | 800 };
/** Raw RGBA frames are held until the clip-wide palette is known. */
const GIF_MEMORY_CAP = 512 * 1024 * 1024;

function waitFor(el: HTMLVideoElement, event: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const done = new AbortController();
    const finish = (fn: () => void) => () => {
      done.abort();
      fn();
    };
    el.addEventListener(event, finish(resolve), { signal: done.signal });
    el.addEventListener("error", finish(() => reject(new Error("Cannot read this video. Check the file and its codec."))), {
      signal: done.signal,
    });
    signal.addEventListener("abort", finish(() => reject(signal.reason)), { signal: done.signal });
  });
}

async function seek(el: HTMLVideoElement, time: number, signal: AbortSignal) {
  const seeked = waitFor(el, "seeked", signal);
  el.currentTime = time;
  await seeked;
}

/** Render styled frames by seeking (not real time), then encode an infinitely looping GIF. */
export async function exportGif(
  src: string,
  opts: Composition,
  { fps, maxWidth }: GifSettings,
  signal: AbortSignal,
  onProgress: (progress: number) => void,
): Promise<Blob> {
  const { canvas: stage, ctx: stageCtx } = createSurface(opts, 1);
  const width = Math.min(maxWidth, stage.width);
  const height = Math.max(1, Math.round((stage.height * width) / stage.width));
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const outCtx = out.getContext("2d", { willReadFrequently: true });
  if (!outCtx) throw new Error("Canvas unavailable. Try a smaller GIF width.");
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    const loaded = waitFor(video, "loadeddata", signal);
    video.src = src;
    video.load();
    await loaded;
    if (!Number.isFinite(video.duration)) await seek(video, 1e9, signal);
    const kept = keptSegments(opts.clip, video.duration);
    const count = Math.max(1, Math.ceil(outputDuration(opts.clip, video.duration) * fps - 1e-6));
    const bytes = count * width * height * 4;
    if (bytes > GIF_MEMORY_CAP)
      throw new Error(
        `This GIF needs about ${Math.round(bytes / 2 ** 20)} MB to build (limit ${GIF_MEMORY_CAP / 2 ** 20} MB). Trim the clip, raise the speed, or pick a lower fps or width.`,
      );
    const frames: Uint8ClampedArray[] = [];
    for (let i = 0; i < count; i++) {
      const source = toSource(opts.clip, video.duration, i / fps);
      const segment = kept.find(({ to }) => source < to) ?? kept[kept.length - 1];
      const time = segment ? Math.min(source, segment.to - 0.001) : opts.clip.start;
      await seek(video, time, signal);
      drawFrame(stageCtx, stage, video, opts, stage.width / opts.width, time);
      drawCaptions(stageCtx, captionsOf(opts.clip), time);
      outCtx.fillStyle = "#fff";
      outCtx.fillRect(0, 0, width, height);
      outCtx.drawImage(stage, 0, 0, width, height);
      frames.push(outCtx.getImageData(0, 0, width, height).data);
      onProgress(Math.floor((80 * (i + 1)) / count));
    }
    const palette = buildPalette(frames);
    const parts: BlobPart[] = [gifHeader(width, height, palette)];
    let previous: Uint8Array | null = null;
    for (let i = 0; i < count; i++) {
      signal.throwIfAborted();
      const indices = indexPixels(palette, frames[i]);
      parts.push(gifFrame(width, height, indices, previous, frameDelay(i, fps)) as BlobPart);
      previous = indices;
      onProgress(80 + Math.floor((19 * (i + 1)) / count));
      await new Promise((resolve) => setTimeout(resolve));
    }
    parts.push(GIF_TRAILER as BlobPart);
    return new Blob(parts, { type: "image/gif" });
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}
