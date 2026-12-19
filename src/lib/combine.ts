export type CombineImage = { src: string; name: string; width: number; height: number };
export type CombineLayout = "row" | "column" | "grid" | "before-after" | "stitch";
export type CombineAlign = "start" | "center" | "end";
export type CombineFit = "match-height" | "match-width" | "original";

export type CombineOptions = {
  images: CombineImage[];
  layout: CombineLayout;
  gap: number;
  background: string | "transparent";
  align: CombineAlign;
  fit: CombineFit;
  /** Before/after captions. */
  labels: boolean;
  captions: [string, string];
  divider: boolean;
  corner: number;
  /** Stitch only: rows to drop from the top of image i + 1, in that image's own pixels. */
  overlaps: number[];
};

export const MAX_IMAGES = 8;
/** The editor's documented limits (README, Custom canvas). */
export const MAX_SIDE = 16384;
export const MAX_PIXELS = 67_108_864;

/** One image's size after fitting, minus the rows trimmed from its top. */
type Item = { width: number; height: number; top: number };
export type Rect = { x: number; y: number; width: number; height: number };
type Placement = { width: number; height: number; rects: Rect[] };
type LayoutFn = (items: Item[], gap: number, align: CombineAlign) => Placement;

const offset = (space: number, size: number, align: CombineAlign) =>
  align === "start" ? 0 : align === "end" ? space - size : (space - size) / 2;

function row(items: Item[], gap: number, align: CombineAlign): Placement {
  const height = Math.max(...items.map((item) => item.height));
  let x = 0;
  const rects = items.map((item) => {
    const rect = { x, y: offset(height, item.height, align), width: item.width, height: item.height };
    x += item.width + gap;
    return rect;
  });
  return { width: x - gap, height, rects };
}

function column(items: Item[], gap: number, align: CombineAlign): Placement {
  const width = Math.max(...items.map((item) => item.width));
  let y = 0;
  const rects = items.map((item) => {
    const height = item.height - item.top;
    const rect = { x: offset(width, item.width, align), y, width: item.width, height };
    y += height + gap;
    return rect;
  });
  return { width, height: y - gap, rects };
}

function grid(items: Item[], gap: number, align: CombineAlign): Placement {
  const columns = Math.ceil(Math.sqrt(items.length));
  const rows = Math.ceil(items.length / columns);
  const widths = Array.from({ length: columns }, (_, c) => Math.max(0, ...items.filter((_, i) => i % columns === c).map((item) => item.width)));
  const heights = Array.from({ length: rows }, (_, r) =>
    Math.max(0, ...items.slice(r * columns, r * columns + columns).map((item) => item.height)),
  );
  const start = (sizes: number[], index: number) => sizes.slice(0, index).reduce((sum, size) => sum + size + gap, 0);
  const rects = items.map((item, i) => {
    const c = i % columns;
    const r = Math.floor(i / columns);
    return {
      x: start(widths, c) + offset(widths[c], item.width, align),
      y: start(heights, r) + offset(heights[r], item.height, align),
      width: item.width,
      height: item.height,
    };
  });
  return { width: start(widths, columns) - gap, height: start(heights, rows) - gap, rects };
}

/** Every layout in one table: each turns fitted sizes into destination rectangles and a canvas size. */
export const layouts: Record<CombineLayout, { name: string; fit: CombineFit; limit: number; layout: LayoutFn }> = {
  row: { name: "Side by side", fit: "match-height", limit: MAX_IMAGES, layout: row },
  column: { name: "Stacked", fit: "match-width", limit: MAX_IMAGES, layout: column },
  grid: { name: "Grid", fit: "original", limit: MAX_IMAGES, layout: grid },
  "before-after": { name: "Before / after", fit: "match-height", limit: 2, layout: row },
  stitch: { name: "Stitch long page", fit: "match-width", limit: MAX_IMAGES, layout: (items, _gap, align) => column(items, 0, align) },
};

function fitted(options: CombineOptions): Item[] {
  const { images, fit } = options;
  const tallest = Math.max(...images.map((image) => image.height));
  const widest = Math.max(...images.map((image) => image.width));
  return images.map((image, i) => {
    const scale = fit === "match-height" ? tallest / image.height : fit === "match-width" ? widest / image.width : 1;
    const top = options.layout === "stitch" && i > 0 ? (options.overlaps[i - 1] ?? 0) * scale : 0;
    return { width: Math.round(image.width * scale), height: Math.round(image.height * scale), top: Math.round(top) };
  });
}

export type Plan = Placement & { images: CombineImage[]; tops: number[]; scale: number; notice: string };

/** Layout plus the size cap, without touching pixels. */
export function plan(options: CombineOptions): Plan | null {
  const entry = layouts[options.layout];
  const images = options.images.slice(0, entry.limit);
  if (!images.length) return null;
  const items = fitted({ ...options, images });
  const gap = Math.max(0, Math.round(options.gap));
  const placement = entry.layout(items, gap, options.align);
  const scale = Math.min(1, MAX_SIDE / placement.width, MAX_SIDE / placement.height, Math.sqrt(MAX_PIXELS / (placement.width * placement.height)));
  const notices: string[] = [];
  if (options.images.length > images.length) notices.push(`${entry.name} uses the first ${entry.limit} screenshots.`);
  if (scale < 1) notices.push(`Scaled to ${Math.floor(scale * 100)}% to stay within 16,384 px per side and 67 megapixels.`);
  return {
    width: Math.max(1, Math.floor(placement.width * scale)),
    height: Math.max(1, Math.floor(placement.height * scale)),
    rects: placement.rects.map((rect) => ({ x: rect.x * scale, y: rect.y * scale, width: rect.width * scale, height: rect.height * scale })),
    images,
    tops: items.map((item, i) => item.top / (item.height / images[i].height)),
    scale,
    notice: notices.join(" "),
  };
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

export async function renderCombined(options: CombineOptions) {
  const layout = plan(options);
  if (!layout) throw new Error("Add at least one screenshot.");
  const sources = await Promise.all(layout.images.map((image) => load(image.src)));
  const canvas = document.createElement("canvas");
  canvas.width = layout.width;
  canvas.height = layout.height;
  const context = canvas.getContext("2d")!;
  if (options.background !== "transparent") {
    context.fillStyle = options.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.imageSmoothingQuality = "high";
  const corner = Math.max(0, options.corner) * layout.scale;
  layout.rects.forEach((rect, i) => {
    const image = layout.images[i];
    const top = layout.tops[i];
    context.save();
    if (corner > 0 && options.layout !== "stitch") {
      context.beginPath();
      context.roundRect(rect.x, rect.y, rect.width, rect.height, corner);
      context.clip();
    }
    context.drawImage(sources[i], 0, top, image.width, image.height - top, rect.x, rect.y, rect.width, rect.height);
    context.restore();
  });
  if (options.divider && options.layout !== "stitch") drawDividers(context, layout, options);
  if (options.labels && options.layout === "before-after") {
    layout.rects.forEach((rect, i) => drawLabel(context, rect, options.captions[i] ?? "", layout.scale));
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not render the image.");
  return { blob, width: layout.width, height: layout.height, notice: layout.notice };
}

/** A line centred in each gap between neighbours, along the shared edge. */
function drawDividers(context: CanvasRenderingContext2D, layout: Plan, options: CombineOptions) {
  const line = Math.max(2, Math.round(Math.min(layout.width, layout.height) / 300));
  context.fillStyle = options.background === "transparent" || isLight(options.background) ? "#111827" : "#ffffff";
  const sorted = [...layout.rects];
  for (const a of sorted) {
    for (const b of sorted) {
      if (b.x >= a.x + a.width - 0.5 && Math.abs(b.y - a.y) < 1 && !sorted.some((c) => c !== a && c !== b && c.x > a.x && c.x < b.x && Math.abs(c.y - a.y) < 1)) {
        const x = (a.x + a.width + b.x) / 2 - line / 2;
        context.fillRect(x, Math.min(a.y, b.y), line, Math.max(a.height, b.height));
      }
      if (b.y >= a.y + a.height - 0.5 && Math.abs(b.x - a.x) < 1 && !sorted.some((c) => c !== a && c !== b && c.y > a.y && c.y < b.y && Math.abs(c.x - a.x) < 1)) {
        const y = (a.y + a.height + b.y) / 2 - line / 2;
        context.fillRect(Math.min(a.x, b.x), y, Math.max(a.width, b.width), line);
      }
    }
  }
}

function drawLabel(context: CanvasRenderingContext2D, rect: Rect, text: string, scale: number) {
  if (!text.trim()) return;
  const size = Math.max(12, Math.round(Math.min(rect.width, rect.height) / 14)) * Math.max(scale, 0.5);
  context.font = `600 ${size}px system-ui, sans-serif`;
  const pad = size * 0.5;
  const width = Math.min(context.measureText(text).width + pad * 2, rect.width - pad * 2);
  const x = rect.x + pad;
  const y = rect.y + pad;
  context.fillStyle = "rgba(17, 24, 39, 0.85)";
  context.beginPath();
  context.roundRect(x, y, width, size + pad * 1.2, size / 2);
  context.fill();
  context.fillStyle = "#ffffff";
  context.textBaseline = "middle";
  context.fillText(text, x + pad, y + (size + pad * 1.2) / 2, width - pad * 2);
}

function isLight(color: string) {
  const match = /^#?([0-9a-f]{6})$/i.exec(color);
  if (!match) return true;
  const value = parseInt(match[1], 16);
  return ((value >> 16) & 255) * 0.299 + ((value >> 8) & 255) * 0.587 + (value & 255) * 0.114 > 150;
}

const MIN_OVERLAP = 8;

/**
 * Largest k where the last k row hashes of `a` equal the first k of `b`.
 * A band whose rows are all identical says nothing about alignment, so it never counts.
 */
export function findOverlap(a: ArrayLike<number>, b: ArrayLike<number>) {
  for (let k = Math.min(a.length, b.length) - 1; k >= MIN_OVERLAP; k--) {
    let same = true;
    let varied = false;
    for (let i = 0; i < k; i++) {
      if (a[a.length - k + i] !== b[i]) {
        same = false;
        break;
      }
      if (b[i] !== b[0]) varied = true;
    }
    if (same && varied) return k;
  }
  return 0;
}

/** Per-row hashes on a copy shrunk to 32 columns; rows stay one to one with the source. */
async function rowHashes(image: CombineImage) {
  const source = await load(image.src);
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(source, 0, 0, 32, image.height);
  const pixels = context.getImageData(0, 0, 32, image.height).data;
  const hashes = new Uint32Array(image.height);
  for (let y = 0; y < image.height; y++) {
    let hash = 2166136261;
    for (let i = y * 128; i < y * 128 + 128; i++) hash = Math.imul(hash ^ (pixels[i] >> 3), 16777619);
    hashes[y] = hash >>> 0;
  }
  return hashes;
}

/** Overlap between each consecutive pair, in pixels of the later image. Pairs of different widths are not compared. */
export async function detectOverlaps(images: CombineImage[]) {
  const hashes = await Promise.all(images.map(rowHashes));
  return images.slice(1).map((image, i) => (image.width === images[i].width ? findOverlap(hashes[i], hashes[i + 1]) : 0));
}
