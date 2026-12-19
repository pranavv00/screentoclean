import type {
  AspectRatio,
  BrowserFrame,
  CardTransform,
  DeviceBezel,
  DeviceMockup,
  Headline,
  Logo,
  ShadowStyle,
  Tilt,
} from "@/store/useEditorStore";

/** Shared by the DOM preview and the Canvas-2D export so both render the same text. */
export const WATERMARK_FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";
export const FRAME_FONT = WATERMARK_FONT;
/** Distance in preview px between the watermark and the canvas edge. */
export const WATERMARK_MARGIN = 16;

export function frameKind(frame: BrowserFrame) {
  return frame.replace("-light", "") as Exclude<BrowserFrame, "mac-light" | "windows-light">;
}

export function frameColors(frame: BrowserFrame) {
  const light = frame.endsWith("-light");
  return {
    bar: light ? (frame === "mac-light" ? "#e8e8e8" : "#f3f3f3") : frame === "mac" ? "#2d2d2d" : "#1c1c1c",
    icon: light ? "#333333" : "#ffffff",
    text: light ? "rgba(0,0,0,0.6)" : "rgba(255,255,255,0.7)",
  };
}

/** Screen-plus-bezel aspect (width / height) of each single-device mockup. */
export const DEVICE_ASPECT = { iphone: 9 / 19, ipad: 3 / 4 } as const;

/** Body, inner trim, stand and camera colours of every device mockup. */
export function bezelColors(bezel: DeviceBezel) {
  return bezel === "light"
    ? { body: "#d9dadf", base: "#c4c6cc", detail: "#9a9ca3", camera: "#2a2a30" }
    : { body: "#16161a", base: "#2b2b31", detail: "#0b0b0d", camera: "#000000" };
}

/** A rounded rectangle of a drawn device, in units of the device box width (x, y, w, h and radius r). */
export type DevicePart = { x: number; y: number; w: number; h: number; r: number; fill: "body" | "base" | "detail" | "camera" };
/**
 * A device drawn from data: `aspect` is the whole drawing's width / height, `parts` paint in order before the
 * screen and `over` after it. The preview and the export both draw exactly these rectangles.
 */
export type DeviceSpec = { aspect: number; parts: DevicePart[]; screen: Omit<DevicePart, "fill">; over: DevicePart[] };

export const DRAWN_DEVICES = {
  macbook: {
    aspect: 1 / 0.6,
    parts: [
      { x: 0.06, y: 0, w: 0.88, h: 0.565, r: 0.022, fill: "body" },
      { x: 0, y: 0.56, w: 1, h: 0.04, r: 0.012, fill: "base" },
    ],
    screen: { x: 0.075, y: 0.016, w: 0.85, h: 0.53, r: 0.006 },
    over: [
      { x: 0.465, y: 0.016, w: 0.07, h: 0.014, r: 0.006, fill: "body" },
      { x: 0.43, y: 0.56, w: 0.14, h: 0.01, r: 0.005, fill: "detail" },
    ],
  },
  android: {
    aspect: 1 / 2.1,
    parts: [{ x: 0, y: 0, w: 1, h: 2.1, r: 0.12, fill: "body" }],
    screen: { x: 0.035, y: 0.035, w: 0.93, h: 2.03, r: 0.09 },
    over: [{ x: 0.47, y: 0.065, w: 0.06, h: 0.06, r: 0.03, fill: "camera" }],
  },
  monitor: {
    aspect: 1 / 0.75,
    parts: [
      { x: 0.45, y: 0.59, w: 0.1, h: 0.13, r: 0, fill: "base" },
      { x: 0.32, y: 0.715, w: 0.36, h: 0.035, r: 0.015, fill: "base" },
      { x: 0, y: 0, w: 1, h: 0.6, r: 0.016, fill: "body" },
    ],
    screen: { x: 0.018, y: 0.018, w: 0.964, h: 0.53, r: 0.004 },
    over: [{ x: 0.49, y: 0.567, w: 0.02, h: 0.012, r: 0.006, fill: "detail" }],
  },
} satisfies Record<string, DeviceSpec>;

export type DrawnDevice = keyof typeof DRAWN_DEVICES;
export const drawnDevice = (mockup: DeviceMockup): DeviceSpec | null =>
  mockup in DRAWN_DEVICES ? DRAWN_DEVICES[mockup as DrawnDevice] : null;

/** Title line height and subtitle size, as multiples of the title size. */
const LINE = 1.2;
const SUBTITLE = 0.5;
/** Gap between the headline and the card, as a multiple of the title size. */
const HEADLINE_GAP = 0.6;
export const headlineFont = (weight: number, size: number) => `${weight} ${size}px ${WATERMARK_FONT}`;

let measurer: CanvasRenderingContext2D | null = null;
/** Greedy word wrap of `text` to `width` with canvas metrics; a word wider than the line keeps its own line. */
function wrap(text: string, font: string, width: number) {
  measurer ??= document.createElement("canvas").getContext("2d");
  if (!measurer || !text.trim()) return [];
  measurer.font = font;
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && measurer.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** One wrapped line: `y` is its top in preview px from the headline's top, `height` its line box. */
export type HeadlineLine = { text: string; weight: number; size: number; y: number; height: number };
/**
 * The headline wrapped to the canvas width inside the padding, in preview px. Both renderers draw these lines,
 * so the line breaks cannot differ. `band` is the height the card gives up on the headline's side.
 */
export function layoutHeadline(headline: Headline | null, canvasWidth: number, padding: number) {
  if (!headline || !(headline.title.trim() || headline.subtitle.trim())) return null;
  const width = Math.max(1, canvasWidth - 2 * padding);
  const lines: HeadlineLine[] = [];
  let y = 0;
  for (const [text, weight, size] of [
    ...wrap(headline.title, headlineFont(headline.weight, headline.size), width).map(
      (text) => [text, headline.weight, headline.size] as const,
    ),
    ...wrap(headline.subtitle, headlineFont(400, headline.size * SUBTITLE), width).map(
      (text) => [text, 400, headline.size * SUBTITLE] as const,
    ),
  ]) {
    lines.push({ text, weight, size, y, height: size * LINE });
    y += size * LINE;
  }
  return { lines, height: y, band: y + headline.size * HEADLINE_GAP, width };
}

/**
 * CSS box of #screenshot-preview for a ratio: padding and size. CanvasArea renders it and batch.ts lays out
 * hidden copies with it, so both measure the same card. `band` is the headline band in px.
 */
export function canvasBoxStyle(
  aspectRatio: AspectRatio,
  deviceMockup: DeviceMockup,
  padding: number,
  header: number,
  source: { width: number; height: number } | null,
  headline: { position: "top" | "bottom"; band: number } | null,
) {
  const ratio = aspectRatio === "auto" ? (deviceMockup === "none" ? null : "16/9") : aspectRatio.replace("custom:", "");
  // Cap padding at 18% of the canvas box itself, so a wide, short canvas (X header on a phone) keeps room for
  // the screenshot. Without a fixed ratio the box size depends on the padding, so cap against the stage instead.
  const pad = ratio
    ? `min(${padding}px, 0.18 * min(100cqw, 100cqh * (${ratio})), 0.18 * min(100cqw / (${ratio}), 100cqh))`
    : `min(${padding}px, 18cqw, 18cqh)`;
  const band = headline?.band ?? 0;
  const style: Record<string, string> = {
    padding: `calc(${pad})`,
    ...(headline && { [headline.position === "top" ? "paddingTop" : "paddingBottom"]: `calc(${pad} + ${band}px)` }),
  };
  if (ratio) return { ...style, aspectRatio: ratio, width: `min(100cqw, 100cqh * ${ratio})`, height: "" };
  if (!source?.width || !source.height) return { ...style, aspectRatio: "", width: "100%", height: "100%" };
  const mediaRatio = source.width / source.height;
  const extra = header + band;
  return {
    ...style,
    aspectRatio: "",
    width: `min(100cqw, ${source.width}px + 2 * ${pad}, (100cqh - 2 * ${pad} - ${extra}px) * ${mediaRatio} + 2 * ${pad})`,
    height: `min(100cqh, ${source.height + extra}px + 2 * ${pad}, (100cqw - 2 * ${pad}) / ${mediaRatio} + 2 * ${pad} + ${extra}px)`,
  };
}

/** Largest box of the given aspect that fits inside width × height. Preview and export both size devices with it. */
export function fitAspect(width: number, height: number, aspect: number) {
  return width / height > aspect ? { width: height * aspect, height } : { width, height: width / aspect };
}

/** Shadow colour for cards and devices: the chosen colour at 50% alpha, in both preview CSS and export canvas. */
export const shadowColor = (style: ShadowStyle) => style.color + "80";
/** Like CSS box-shadow, a shadow with no blur still shows when it is offset. */
export const hasShadow = (blur: number, style: ShadowStyle) => blur > 0 || style.offsetY !== 0;

export const isTilted = (tilt: Tilt) => tilt.x !== 0 || tilt.y !== 0;

/** CSS for the card's perspective tilt. Rotate, scale and offset are applied after it, as in projectCardPoint. */
export const tiltCss = (tilt: Tilt) => `perspective(${tilt.perspective}px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`;

/**
 * Where a point of the untransformed card lands on the canvas, in the order the preview's CSS applies it:
 * `perspective rotateX rotateY` about the card centre, then scale, in-plane rotate and offset.
 * `card` is the untransformed card box and `canvas` the canvas size, both in output px; `unit` is output px
 * per preview px, so the preview-px perspective distance scales with the output.
 */
export function projectCardPoint(
  px: number,
  py: number,
  card: { x: number; y: number; width: number; height: number },
  canvas: { width: number; height: number },
  transform: CardTransform,
  tilt: Tilt,
  unit: number,
): [number, number] {
  const cx = card.x + card.width / 2;
  const cy = card.y + card.height / 2;
  const a = (tilt.x * Math.PI) / 180;
  const b = (tilt.y * Math.PI) / 180;
  const x = px - cx;
  const y = py - cy;
  // rotateY, then rotateX, then perspective(d): w = 1 - z / d.
  const z1 = -x * Math.sin(b);
  const x2 = x * Math.cos(b);
  const y2 = y * Math.cos(a) - z1 * Math.sin(a);
  const z2 = y * Math.sin(a) + z1 * Math.cos(a);
  const w = 1 - z2 / (tilt.perspective * unit);
  const r = (transform.rotate * Math.PI) / 180;
  const sx = (x2 / w) * transform.scale;
  const sy = (y2 / w) * transform.scale;
  return [
    cx + (transform.x / 100) * canvas.width + sx * Math.cos(r) - sy * Math.sin(r),
    cy + (transform.y / 100) * canvas.height + sx * Math.sin(r) + sy * Math.cos(r),
  ];
}

/** The logo's box on a canvas of the given size; `unit` is canvas px per preview px. */
export function logoBox(logo: Logo, canvas: { width: number; height: number }, unit: number) {
  const m = WATERMARK_MARGIN * unit;
  const width = logo.size * unit;
  const height = width / logo.aspect;
  return {
    x: logo.position[1] === "l" ? m : canvas.width - m - width,
    y: logo.position[0] === "t" ? m : canvas.height - m - height,
    width,
    height,
  };
}

export async function decodeImage(src: string | undefined) {
  if (!src) return undefined;
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
