/**
 * Animated GIF89a encoder: one median-cut palette per clip, LZW with
 * variable code width, and frame-difference transparency.
 * Pure (no DOM) so tests can run it in Node.
 */

/** Index 255 is reserved for "pixel unchanged since the previous frame". */
const TRANSPARENT = 255;
const MAX_COLORS = 255;

export type Palette = { colors: Uint8Array; lookup: Int16Array };

const key = (r: number, g: number, b: number) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

/** Median cut over a 15-bit colour histogram sampled from every frame (RGBA, opaque). */
export function buildPalette(frames: ArrayLike<number>[], stride = 2): Palette {
  const histogram = new Uint32Array(32768);
  for (const pixels of frames)
    for (let i = 0; i < pixels.length; i += 4 * stride) histogram[key(pixels[i], pixels[i + 1], pixels[i + 2])]++;
  const used: number[] = [];
  for (let k = 0; k < histogram.length; k++) if (histogram[k]) used.push(k);
  const channel = (k: number, c: number) => (k >> (10 - 5 * c)) & 31;
  let boxes: number[][] = [used];
  while (boxes.length < MAX_COLORS) {
    let best = -1;
    let bestScore = 0;
    let bestChannel = 0;
    boxes.forEach((box, index) => {
      if (box.length < 2) return;
      let count = 0;
      for (const k of box) count += histogram[k];
      for (let c = 0; c < 3; c++) {
        let lo = 31;
        let hi = 0;
        for (const k of box) {
          const v = channel(k, c);
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        const score = (hi - lo) * Math.sqrt(count);
        if (score > bestScore) [best, bestScore, bestChannel] = [index, score, c];
      }
    });
    if (best < 0) break;
    const box = boxes[best].sort((a, b) => channel(a, bestChannel) - channel(b, bestChannel));
    let total = 0;
    for (const k of box) total += histogram[k];
    let half = 0;
    let cut = 1;
    for (; cut < box.length - 1; cut++) {
      half += histogram[box[cut - 1]];
      if (half * 2 >= total) break;
    }
    boxes = [...boxes.slice(0, best), box.slice(0, cut), box.slice(cut), ...boxes.slice(best + 1)];
  }
  const colors = new Uint8Array(256 * 3);
  boxes.forEach((box, index) => {
    let n = 0;
    const sum = [0, 0, 0];
    for (const k of box) {
      const w = histogram[k];
      n += w;
      for (let c = 0; c < 3; c++) sum[c] += ((channel(k, c) << 3) | 4) * w;
    }
    for (let c = 0; c < 3; c++) colors[index * 3 + c] = n ? Math.round(sum[c] / n) : 0;
  });
  const lookup = new Int16Array(32768).fill(-1);
  return { colors: colors.subarray(0, Math.max(1, boxes.length) * 3), lookup };
}

function nearest({ colors, lookup }: Palette, k: number) {
  let index = lookup[k];
  if (index >= 0) return index;
  const r = ((k >> 10) << 3) | 4;
  const g = (((k >> 5) & 31) << 3) | 4;
  const b = ((k & 31) << 3) | 4;
  let best = Infinity;
  for (let i = 0; i < colors.length; i += 3) {
    const d = (colors[i] - r) ** 2 + (colors[i + 1] - g) ** 2 + (colors[i + 2] - b) ** 2;
    if (d < best) [best, index] = [d, i / 3];
  }
  lookup[k] = index;
  return index;
}

/** Map RGBA pixels to palette indices. */
export function indexPixels(palette: Palette, pixels: ArrayLike<number>) {
  const indices = new Uint8Array(pixels.length / 4);
  for (let p = 0, i = 0; p < indices.length; p++, i += 4)
    indices[p] = nearest(palette, key(pixels[i], pixels[i + 1], pixels[i + 2]));
  return indices;
}

let table = new Uint32Array(0);
let generation = 0;

/** GIF LZW (min code size 8, codes up to 12 bits) packed into 255-byte sub-blocks. */
export function lzw(indices: Uint8Array): Uint8Array {
  const min = 8;
  const clear = 1 << min;
  const eoi = clear + 1;
  if (!table.length) table = new Uint32Array(4096 * 256);
  const out = new Uint8Array(Math.ceil(indices.length * 1.6) + 1024);
  let length = 0;
  let bits = 0;
  let pending = 0;
  let size = min + 1;
  let next = eoi + 1;
  const reset = () => {
    generation = (generation + 1) & 0xfffff || 1;
    size = min + 1;
    next = eoi + 1;
  };
  const emit = (code: number) => {
    pending |= code << bits;
    bits += size;
    while (bits >= 8) {
      out[length++] = pending & 255;
      pending >>>= 8;
      bits -= 8;
    }
  };
  reset();
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const slot = (prefix << 8) | k;
    const entry = table[slot];
    if (entry >>> 12 === generation) {
      prefix = entry & 4095;
      continue;
    }
    emit(prefix);
    if (next === 4096) {
      emit(clear);
      reset();
    } else {
      if (next >= 1 << size) size++;
      table[slot] = (generation << 12) | next++;
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) out[length++] = pending & 255;
  const blocks = new Uint8Array(length + Math.ceil(length / 255) + 2);
  let o = 0;
  blocks[o++] = min;
  for (let i = 0; i < length; i += 255) {
    const n = Math.min(255, length - i);
    blocks[o++] = n;
    blocks.set(out.subarray(i, i + n), o);
    o += n;
  }
  blocks[o++] = 0;
  return blocks.subarray(0, o);
}

const u16 = (n: number) => [n & 255, (n >> 8) & 255];

/** Header, logical screen, global palette and NETSCAPE2.0 infinite loop. */
export function gifHeader(width: number, height: number, palette: Palette) {
  const colors = new Uint8Array(256 * 3);
  colors.set(palette.colors);
  return new Uint8Array([
    ...[0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
    ...u16(width),
    ...u16(height),
    0xf7,
    0,
    0,
    ...colors,
    ...[0x21, 0xff, 11, ...Array.from("NETSCAPE2.0", (c) => c.charCodeAt(0)), 3, 1, 0, 0, 0],
  ]);
}

/**
 * One frame. Pixels equal to `previous` become transparent so the decoder
 * keeps the earlier frame there (disposal 1), which shrinks the LZW stream.
 */
export function gifFrame(
  width: number,
  height: number,
  indices: Uint8Array,
  previous: Uint8Array | null,
  delay: number,
) {
  let data = indices;
  if (previous) {
    data = new Uint8Array(indices.length);
    for (let i = 0; i < indices.length; i++) data[i] = indices[i] === previous[i] ? TRANSPARENT : indices[i];
  }
  const head = [
    ...[0x21, 0xf9, 4, (1 << 2) | (previous ? 1 : 0), ...u16(delay), TRANSPARENT, 0],
    ...[0x2c, 0, 0, 0, 0, ...u16(width), ...u16(height), 0],
  ];
  const body = lzw(data);
  const frame = new Uint8Array(head.length + body.length);
  frame.set(head);
  frame.set(body, head.length);
  return frame;
}

export const GIF_TRAILER = new Uint8Array([0x3b]);

/** Delay in centiseconds for frame `i`, spread so the total stays exact at any fps. */
export const frameDelay = (i: number, fps: number) => Math.round(((i + 1) * 100) / fps) - Math.round((i * 100) / fps);

/** Whole-file convenience for small inputs (tests, previews). */
export function encodeGif(width: number, height: number, frames: Uint8ClampedArray[], fps: number) {
  const palette = buildPalette(frames, 1);
  const parts: Uint8Array[] = [gifHeader(width, height, palette)];
  let previous: Uint8Array | null = null;
  frames.forEach((pixels, i) => {
    const indices = indexPixels(palette, pixels);
    parts.push(gifFrame(width, height, indices, previous, frameDelay(i, fps)));
    previous = indices;
  });
  parts.push(GIF_TRAILER);
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
