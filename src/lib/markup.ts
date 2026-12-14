import { adjustColors, neutral, type Adjustments } from "./imageAdjustments";
export type Box = { x: number; y: number; w: number; h: number };
export type Layer = Box & {
  angle?: number;
  group?: string;
  points?: Pick<Box, "x" | "y">[];
  kind: "Line" | "Step" | "Pen" | "Redact" | "Arrow" | "Box" | "Ellipse" | "Highlight" | "Text";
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

export function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer) {
  if (layer.hidden) return;
  const { x, y, w, h, stroke, kind, color, text } = layer;
  ctx.save();
  if (layer.angle && kind !== "Redact") {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((layer.angle * Math.PI) / 180);
    ctx.translate(-x - w / 2, -y - h / 2);
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = stroke;
  ctx.beginPath();
  switch (kind) {
    case "Redact": {
      const area = bounds(layer);
      ctx.fillStyle = "#000";
      ctx.fillRect(Math.floor(area.x), Math.floor(area.y), Math.ceil(area.w) + 1, Math.ceil(area.h) + 1);
      break;
    }
    case "Line":
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h);
      ctx.stroke();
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
      ctx.globalAlpha = 0.42;
      ctx.fillRect(x, y, w, h);
      break;
    case "Box":
      ctx.strokeRect(x, y, w, h);
      break;
    case "Ellipse":
      ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case "Text":
      ctx.font = `bold ${stroke * 5}px sans-serif`;
      ctx.textBaseline = "top";
      ctx.fillText(text, x, y);
      break;
    case "Arrow": {
      ctx.translate(x + w, y + h);
      ctx.rotate(Math.atan2(h, w));
      const size = Math.min(stroke * 4, Math.hypot(w, h) / 2);
      ctx.moveTo(-Math.hypot(w, h), 0);
      ctx.lineTo(0, 0);
      ctx.lineTo(-size, -size * 0.6);
      ctx.moveTo(0, 0);
      ctx.lineTo(-size, size * 0.6);
      ctx.stroke();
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
  for (const layer of markup.layers) drawLayer(ctx, layer);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Image too large"))));
  });
}
