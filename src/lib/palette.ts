type Rgb = [number, number, number];

const SAMPLE = 64;
const MIN_DISTANCE = 64;

const hex = ([r, g, b]: Rgb) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const distance = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Rgb;

/** Picks 4 dominant, visually distinct colours from RGBA pixels, preferring ones that are neither near-white nor near-black. */
export function dominantColors(pixels: Uint8ClampedArray): string[] {
  const buckets = new Map<number, { count: number; sum: Rgb }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const key = ((pixels[i] >> 5) << 6) | ((pixels[i + 1] >> 5) << 3) | (pixels[i + 2] >> 5);
    const bucket = buckets.get(key) ?? { count: 0, sum: [0, 0, 0] };
    bucket.count++;
    bucket.sum[0] += pixels[i];
    bucket.sum[1] += pixels[i + 1];
    bucket.sum[2] += pixels[i + 2];
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .map(({ count, sum }) => sum.map((v) => v / count) as Rgb);
  const extreme = (c: Rgb) => Math.max(...c) < 40 || Math.min(...c) > 215;
  const picked: Rgb[] = [];
  for (const candidate of [...ranked.filter((c) => !extreme(c)), ...ranked.filter(extreme)]) {
    if (picked.length === 4) break;
    if (picked.every((c) => distance(c, candidate) >= MIN_DISTANCE)) picked.push(candidate);
  }
  if (picked.length === 0) picked.push([99, 102, 241]);
  // Too few distinct colours: derive lighter and darker shades of the strongest one.
  for (let i = 0; picked.length < 4; i++) picked.push(mix(picked[0], i % 2 ? [0, 0, 0] : [255, 255, 255], 0.45));
  return picked.map(hex);
}

/** Samples an image on a small canvas. Returns null when the pixels cannot be read (for example a tainted canvas). */
export function imageColors(image: HTMLImageElement): string[] | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE;
    canvas.height = SAMPLE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, SAMPLE, SAMPLE);
    return dominantColors(ctx.getImageData(0, 0, SAMPLE, SAMPLE).data);
  } catch {
    return null;
  }
}

/** Two two-colour gradients and two solids, in the form the export parser reads. */
export function suggestedBackgrounds([a, b, c, d]: string[]) {
  return [
    { type: "gradient", value: `linear-gradient(135deg, ${a} 0%, ${b} 100%)` },
    { type: "gradient", value: `linear-gradient(45deg, ${c} 0%, ${d} 100%)` },
    { type: "solid", value: a },
    { type: "solid", value: c },
  ] as const;
}
