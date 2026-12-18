import type { BrowserFrame, CardTransform, Logo, ShadowStyle, Tilt } from "@/store/useEditorStore";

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
