import type { AspectRatio } from "@/store/useEditorStore";

export const neutral = {
  turns: 0,
  flipX: false,
  flipY: false,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  opacity: 100,
};
export type Adjustments = typeof neutral;

export function outputSize(ratio: AspectRatio) {
  if (!ratio.startsWith("custom:")) return null;
  const [width, height] = ratio.slice(7).split("/").map(Number);
  return { width, height };
}

export async function adjustColors(ctx: CanvasRenderingContext2D, filter: Adjustments, signal?: AbortSignal) {
  const { width, height } = ctx.canvas;
  const { brightness, contrast, saturation } = filter;
  if (brightness === 100 && contrast === 100 && saturation === 100) return;
  const scale = (brightness * contrast) / 10000;
  const offset = 127.5 * (1 - contrast / 100);
  const color = saturation / 100;
  const rows = Math.max(1, Math.floor(512000 / width));
  for (let y = 0; y < height; y += rows) {
    signal?.throwIfAborted();
    const pixels = ctx.getImageData(0, y, width, Math.min(rows, height - y));
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const gray = (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) * (1 - color);
      data[i] = (gray + data[i] * color) * scale + offset;
      data[i + 1] = (gray + data[i + 1] * color) * scale + offset;
      data[i + 2] = (gray + data[i + 2] * color) * scale + offset;
    }
    ctx.putImageData(pixels, 0, y);
    if (y + rows < height) await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
