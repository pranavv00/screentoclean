import { adjustColors, neutral, type Adjustments } from "./imageAdjustments";
export type Box = { x: number; y: number; w: number; h: number };
export type Kind =
  | "Line"
  | "Step"
  | "Pen"
  | "Redact"
  | "Blur"
  | "Pixelate"
  | "Spotlight"
  | "Magnifier"
  | "Emoji"
  | "Callout"
  | "Arrow"
  | "Box"
  | "Ellipse"
  | "Highlight"
  | "Text"
  | "Measure";
/** Region kinds stay axis-aligned: they cover or sample source pixels, so rotating them is meaningless. */
export const upright = (kind: Kind) =>
  kind === "Redact" || kind === "Blur" || kind === "Pixelate" || kind === "Spotlight" || kind === "Magnifier";
/** What a layer can sample. `source` is a canvas, never the raw image, so only `sceneOf` can build one. */
export type Scene = { source: HTMLCanvasElement; layers: Layer[] };
/** Solid redactions are painted into the sampled pixels first, so Blur, Pixelate and Magnifier cannot expose them. */
export function sceneOf(image: HTMLImageElement, layers: Layer[]): Scene {
  const source = document.createElement("canvas");
  source.width = image.naturalWidth;
  source.height = image.naturalHeight;
  const ctx = source.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(image, 0, 0);
  const scene = { source, layers };
  for (const layer of layers) if (layer.kind === "Redact") drawLayer(ctx, layer, scene);
  return scene;
}
type Point = Pick<Box, "x" | "y">;
export type Layer = Box & {
  angle?: number;
  /** Line, Arrow: control point of a quadratic curve, as an offset from the chord's midpoint. */
  bend?: Point;
  /** Arrow: where heads go; absent means the end only. */
  heads?: "end" | "both";
  /** Line, Arrow, Box, Ellipse. */
  dashed?: boolean;
  /** Shapes and highlights, 0–1; absent means opaque. */
  opacity?: number;
  /** Text: absent means bold, as before these options existed. */
  bold?: boolean;
  /** Text: background colour behind the label. */
  fill?: string;
  /** Text: contrasting outline around each glyph. */
  outline?: boolean;
  align?: "left" | "center";
  /** Measure: label the W×H box spanned by the line instead of its length. */
  area?: boolean;
  group?: string;
  points?: Pick<Box, "x" | "y">[];
  kind: Kind;
  name: string;
  color: string;
  stroke: number;
  text: string;
  hidden: boolean;
  locked: boolean;
};
export type Markup = { adjustments?: Adjustments; crop: Box | null; layers: Layer[] };
export const blankMarkup: Markup = { crop: null, layers: [] };

export function bounds({ x, y, w, h }: Box) {
  return { x: Math.min(x, x + w), y: Math.min(y, y + h), w: Math.abs(w), h: Math.abs(h) };
}

/** The quadratic curve's control point of a bent Line or Arrow. */
export function control(l: Layer): Point | undefined {
  return l.bend && { x: l.x + l.w / 2 + l.bend.x, y: l.y + l.h / 2 + l.bend.y };
}
/** Points along a Line/Arrow/Measure from start to end, following the curve when bent. */
export function path(l: Layer, steps = 32): Point[] {
  const c = control(l);
  const end = { x: l.x + l.w, y: l.y + l.h };
  if (!c) return [l, end];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps,
      u = 1 - t;
    return { x: u * u * l.x + 2 * u * t * c.x + t * t * end.x, y: u * u * l.y + 2 * u * t * c.y + t * t * end.y };
  });
}
export const textLines = (text: string) => text.split("\n");
export const lineHeight = (size: number) => size * 1.2;
export const textFont = (l: Pick<Layer, "bold" | "stroke">) => `${l.bold === false ? "" : "bold "}${l.stroke * 5}px sans-serif`;
/** What a Measure layer reads, in source pixels. */
export function measureLabel(l: Layer) {
  return l.area ? `${Math.abs(l.w)} × ${Math.abs(l.h)}` : `${Math.round(Math.hypot(l.w, l.h))} px`;
}

function head(ctx: CanvasRenderingContext2D, tip: Point, from: Point, size: number) {
  const a = Math.atan2(tip.y - from.y, tip.x - from.x);
  for (const side of [-1, 1]) {
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(
      tip.x - size * Math.cos(a) + side * size * 0.6 * Math.sin(a),
      tip.y - size * Math.sin(a) - side * size * 0.6 * Math.cos(a),
    );
  }
}
function stroked(ctx: CanvasRenderingContext2D, l: Layer) {
  const c = control(l);
  ctx.moveTo(l.x, l.y);
  if (c) ctx.quadraticCurveTo(c.x, c.y, l.x + l.w, l.y + l.h);
  else ctx.lineTo(l.x + l.w, l.y + l.h);
  ctx.stroke();
}

/** Averages `area` down to width×height by halving, so every source pixel contributes whatever the browser's scaler does. */
function scaled(source: CanvasImageSource, area: Box, width: number, height: number) {
  const target = { w: Math.max(1, Math.round(width)), h: Math.max(1, Math.round(height)) };
  let from = source;
  let region = area;
  for (;;) {
    const w = Math.max(target.w, Math.ceil(region.w / 2));
    const h = Math.max(target.h, Math.ceil(region.h / 2));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(from, region.x, region.y, region.w, region.h, 0, 0, w, h);
    if (w === target.w && h === target.h) return canvas;
    from = canvas;
    region = { x: 0, y: 0, w, h };
  }
}

function contrast(color: string) {
  const n = parseInt(color.slice(1, 7), 16);
  const luma = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return luma > 150 ? "#111" : "#fff";
}

/** A translucent layer is painted opaque to its own pass, then composited once, so its overlapping strokes never darken. */
export function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer, scene: Scene) {
  if (layer.hidden) return;
  const alpha = upright(layer.kind) ? 1 : (layer.opacity ?? 1);
  if (alpha >= 1) return paint(ctx, layer, scene);
  const pass = document.createElement("canvas");
  pass.width = ctx.canvas.width;
  pass.height = ctx.canvas.height;
  const off = pass.getContext("2d");
  if (!off) throw new Error("Canvas unavailable");
  off.setTransform(ctx.getTransform());
  paint(off, layer, scene);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(pass, 0, 0);
  ctx.restore();
}

function paint(ctx: CanvasRenderingContext2D, layer: Layer, scene: Scene) {
  const { x, y, w, h, stroke, kind, color, text } = layer;
  const { source } = scene;
  ctx.save();
  if (layer.angle && !upright(kind)) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((layer.angle * Math.PI) / 180);
    ctx.translate(-x - w / 2, -y - h / 2);
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = stroke;
  if (layer.dashed && (kind === "Line" || kind === "Arrow" || kind === "Box" || kind === "Ellipse"))
    ctx.setLineDash([stroke * 2, stroke * 2.5]);
  ctx.beginPath();
  switch (kind) {
    case "Redact": {
      const area = bounds(layer);
      ctx.fillStyle = "#000";
      ctx.fillRect(Math.floor(area.x), Math.floor(area.y), Math.ceil(area.w) + 1, Math.ceil(area.h) + 1);
      break;
    }
    case "Pixelate":
    case "Blur": {
      const area = bounds(layer);
      if (!area.w || !area.h) break;
      // Both sample down then back up, so the exported pixels never hold the original detail.
      const block = kind === "Pixelate" ? Math.max(16, stroke * 3) : Math.max(8, stroke * 2);
      const small = scaled(source, area, area.w / block, area.h / block);
      ctx.imageSmoothingEnabled = kind === "Blur";
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(small, area.x, area.y, area.w, area.h);
      break;
    }
    case "Spotlight": {
      const lights = scene.layers.filter((l) => l.kind === "Spotlight" && !l.hidden);
      if (lights[0] !== layer) break;
      const shade = document.createElement("canvas");
      shade.width = source.width;
      shade.height = source.height;
      const dim = shade.getContext("2d")!;
      dim.fillStyle = "rgba(0,0,0,.55)";
      dim.fillRect(0, 0, shade.width, shade.height);
      for (const light of lights) {
        const area = bounds(light);
        dim.clearRect(area.x, area.y, area.w, area.h);
      }
      ctx.drawImage(shade, 0, 0);
      // Each spotlight's colour and size draw its outline, so the inspector controls change the image.
      for (const light of lights) {
        const area = bounds(light);
        ctx.strokeStyle = light.color;
        ctx.lineWidth = light.stroke;
        ctx.strokeRect(area.x, area.y, area.w, area.h);
      }
      break;
    }
    case "Magnifier": {
      const area = bounds(layer);
      const r = Math.min(area.w, area.h) / 2;
      const cx = area.x + area.w / 2,
        cy = area.y + area.h / 2;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.drawImage(source, cx - r / 2, cy - r / 2, r, r, cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
      ctx.lineWidth = Math.max(2, stroke / 2);
      ctx.stroke();
      break;
    }
    case "Emoji":
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `${Math.min(Math.abs(w), Math.abs(h)) * 0.85}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      ctx.fillText(text, x + w / 2, y + h / 2 + Math.abs(h) * 0.04);
      break;
    case "Callout":
      ctx.roundRect(x, y, w, h, stroke * 2);
      ctx.fill();
      ctx.fillStyle = contrast(color);
      ctx.font = `bold ${stroke * 5}px sans-serif`;
      ctx.textBaseline = "top";
      ctx.fillText(text, x + stroke * 2, y + stroke * 2);
      break;
    case "Line":
      stroked(ctx, layer);
      break;
    case "Pen":
      for (const point of layer.points ?? []) ctx.lineTo(x + point.x * w, y + point.y * h);
      ctx.stroke();
      break;
    case "Step": {
      const diameter = Math.min(Math.abs(w), Math.abs(h));
      ctx.arc(x + w / 2, y + h / 2, diameter / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `bold ${diameter * 0.55}px sans-serif`;
      ctx.fillText(text, x + w / 2, y + h / 2, diameter * 0.82);
      break;
    }
    case "Highlight":
      ctx.globalAlpha *= 0.42;
      ctx.fillRect(x, y, w, h);
      break;
    case "Box":
      ctx.strokeRect(x, y, w, h);
      break;
    case "Ellipse":
      ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case "Text": {
      const size = stroke * 5;
      if (layer.fill) {
        const pad = size * 0.25;
        ctx.fillStyle = layer.fill;
        ctx.roundRect(x - pad, y - pad, w + pad * 2, h + pad * 2, pad);
        ctx.fill();
        ctx.fillStyle = color;
      }
      ctx.font = textFont(layer);
      ctx.textBaseline = "top";
      ctx.textAlign = layer.align === "center" ? "center" : "left";
      ctx.strokeStyle = contrast(color);
      ctx.lineWidth = Math.max(2, size * 0.14);
      const left = layer.align === "center" ? x + w / 2 : x;
      for (const [i, line] of textLines(text).entries()) {
        if (layer.outline) ctx.strokeText(line, left, y + i * lineHeight(size));
        ctx.fillText(line, left, y + i * lineHeight(size));
      }
      break;
    }
    case "Arrow": {
      const points = path(layer);
      const size = Math.min(stroke * 4, Math.hypot(w, h) / 2);
      if (!layer.bend && !layer.dashed) {
        // Body and heads as one path in the tip's frame, stroked once: the same pixels straight arrows always had.
        const length = Math.hypot(w, h);
        ctx.translate(x + w, y + h);
        ctx.rotate(Math.atan2(h, w));
        const wings = (tip: number, back: number) => {
          ctx.lineTo(back, -size * 0.6);
          ctx.moveTo(tip, 0);
          ctx.lineTo(back, size * 0.6);
        };
        ctx.moveTo(-length, 0);
        ctx.lineTo(0, 0);
        wings(0, -size);
        if (layer.heads === "both") {
          ctx.moveTo(-length, 0);
          wings(-length, size - length);
        }
        ctx.stroke();
        break;
      }
      stroked(ctx, layer);
      ctx.setLineDash([]);
      ctx.beginPath();
      // Each head points along the curve's tangent at its end, which runs toward the control point.
      head(ctx, points[points.length - 1], control(layer) ?? layer, size);
      if (layer.heads === "both") head(ctx, layer, control(layer) ?? points[points.length - 1], size);
      ctx.stroke();
      break;
    }
    case "Measure": {
      const end = { x: x + w, y: y + h };
      ctx.setLineDash([]);
      if (layer.area) ctx.strokeRect(x, y, w, h);
      else {
        ctx.moveTo(x, y);
        ctx.lineTo(end.x, end.y);
        // End ticks perpendicular to the line.
        const len = Math.hypot(w, h) || 1,
          tick = stroke * 2 + 4;
        const nx = (-h / len) * tick,
          ny = (w / len) * tick;
        for (const p of [layer, end]) {
          ctx.moveTo(p.x - nx, p.y - ny);
          ctx.lineTo(p.x + nx, p.y + ny);
        }
        ctx.stroke();
      }
      const label = measureLabel(layer);
      const font = Math.max(12, stroke * 2 + 10);
      ctx.font = `bold ${font}px sans-serif`;
      const tw = ctx.measureText(label).width + font * 0.6;
      const mid = { x: x + w / 2, y: y + h / 2 };
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(mid.x - tw / 2, mid.y - font * 0.7, tw, font * 1.4, font * 0.3);
      ctx.fill();
      ctx.fillStyle = contrast(color);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, mid.x, mid.y);
      break;
    }
  }
  ctx.restore();
}

export async function flatten(src: string, markup: Markup, signal?: AbortSignal) {
  const source = new Image();
  source.src = src;
  await source.decode();
  const canvas = document.createElement("canvas");
  const crop = markup.crop ?? { x: 0, y: 0, w: source.naturalWidth, h: source.naturalHeight };
  signal?.throwIfAborted();
  const filter = markup.adjustments ?? neutral;
  canvas.width = filter.turns % 2 ? crop.h : crop.w;
  canvas.height = filter.turns % 2 ? crop.w : crop.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(filter.flipX ? -1 : 1, filter.flipY ? -1 : 1);
  ctx.rotate((filter.turns * Math.PI) / 2);
  ctx.translate(-crop.x - crop.w / 2, -crop.y - crop.h / 2);
  ctx.globalAlpha = filter.opacity / 100;
  ctx.drawImage(source, 0, 0);
  ctx.globalAlpha = 1;
  await adjustColors(ctx, filter, signal);
  signal?.throwIfAborted();
  const scene = sceneOf(source, markup.layers);
  for (const layer of markup.layers) drawLayer(ctx, layer, scene);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Image too large"))));
  });
}
