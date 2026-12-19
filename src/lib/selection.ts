import { bounds, path, upright, type Box, type Layer } from "./markup";

export type Point = Pick<Box, "x" | "y">;
export type Guides = { x?: number; y?: number };
export type Grip = "nw" | "ne" | "se" | "sw" | "start" | "end" | "turn" | "bend";
type Handle = Point & { key: Grip };
export const center = ({ x, y, w, h }: Box) => ({ x: x + w / 2, y: y + h / 2 });
export const linear = (l: Layer) => l.kind === "Arrow" || l.kind === "Line" || l.kind === "Measure";
/** Only Line and Arrow bend; the grip sits on the curve at its midpoint. */
export const bendable = (l: Layer) => l.kind === "Arrow" || l.kind === "Line";
const chordMid = (l: Layer) => ({ x: l.x + l.w / 2, y: l.y + l.h / 2 });

function rotate(p: Point, origin: Point, degrees: number) {
  const a = (degrees * Math.PI) / 180;
  const dx = p.x - origin.x,
    dy = p.y - origin.y;
  return {
    x: origin.x + dx * Math.cos(a) - dy * Math.sin(a),
    y: origin.y + dx * Math.sin(a) + dy * Math.cos(a),
  };
}

export function handles(layer: Layer, unit: number): Handle[] {
  const { x, y, w, h } = bounds(layer);
  if (linear(layer)) {
    const ends: Handle[] = [
      { x: layer.x, y: layer.y, key: "start" },
      { x: layer.x + layer.w, y: layer.y + layer.h, key: "end" },
    ];
    // A straight line offers no bend grip, so dragging its middle still moves it; "Curved" adds one.
    if (!bendable(layer) || !layer.bend) return ends;
    const mid = chordMid(layer);
    // B(½) of a quadratic lies halfway from the chord midpoint to the control point.
    return [...ends, { x: mid.x + layer.bend.x / 2, y: mid.y + layer.bend.y / 2, key: "bend" }];
  }
  const corners: Handle[] = [
    { x, y, key: "nw" },
    { x: x + w, y, key: "ne" },
    { x: x + w, y: y + h, key: "se" },
    { x, y: y + h, key: "sw" },
  ];
  if (!upright(layer.kind)) corners.push({ x: x + w / 2, y: y - 24 * unit, key: "turn" });
  return corners.map((p) => ({ ...p, ...rotate(p, center(layer), layer.angle ?? 0) }));
}

export function extent(layer: Layer): Box {
  if (layer.bend) {
    const points = path(layer);
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const x = Math.min(...xs),
      y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  if (!layer.angle) return bounds(layer);
  const corners = handles(layer, 0).slice(0, 4);
  const xs = corners.map((p) => p.x),
    ys = corners.map((p) => p.y);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
export function enclosing(items: Layer[]): Box {
  const all = items.map(extent);
  const x = Math.min(...all.map((r) => r.x)),
    y = Math.min(...all.map((r) => r.y));
  return {
    x,
    y,
    w: Math.max(...all.map((r) => r.x + r.w)) - x,
    h: Math.max(...all.map((r) => r.y + r.h)) - y,
  };
}
export function inside(layer: Layer, point: Point, tolerance: number) {
  const p = rotate(point, center(layer), -(layer.angle ?? 0));
  // An area measurement paints its box, not the diagonal it was dragged along.
  if (linear(layer) && !(layer.kind === "Measure" && layer.area)) {
    const points = path(layer);
    return points.slice(1).some((b, i) => {
      const a = points[i],
        w = b.x - a.x,
        h = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * w + (p.y - a.y) * h) / (w * w + h * h || 1)));
      return Math.hypot(p.x - a.x - t * w, p.y - a.y - t * h) <= tolerance + layer.stroke / 2;
    });
  }
  const { x, y, w, h } = bounds(layer);
  // The magnifier draws a circle of the box's shorter side, not an ellipse filling the box.
  if (layer.kind === "Magnifier")
    return Math.hypot(p.x - x - w / 2, p.y - y - h / 2) <= Math.min(w, h) / 2 + tolerance;
  if (layer.kind === "Ellipse" || layer.kind === "Step")
    return Math.hypot((p.x - x - w / 2) / (w / 2 + tolerance), (p.y - y - h / 2) / (h / 2 + tolerance)) <= 1;
  return p.x >= x - tolerance && p.y >= y - tolerance && p.x <= x + w + tolerance && p.y <= y + h + tolerance;
}

export function resize(layer: Layer, grip: Grip, p: Point, shift: boolean): Layer {
  const mid = center(layer);
  if (grip === "turn") {
    const step = shift ? 15 : 1;
    const angle = Math.round(((Math.atan2(p.y - mid.y, p.x - mid.x) * 180) / Math.PI + 90) / step) * step;
    return { ...layer, angle: (angle + 360) % 360 };
  }
  if (grip === "bend") {
    const mid = chordMid(layer);
    const bend = { x: Math.round((p.x - mid.x) * 2), y: Math.round((p.y - mid.y) * 2) };
    return { ...layer, bend };
  }
  if (grip === "start" || grip === "end") {
    const a = grip === "start" ? p : layer;
    const b = grip === "end" ? p : { x: layer.x + layer.w, y: layer.y + layer.h };
    if (Math.hypot(a.x - b.x, a.y - b.y) < 2) return layer;
    return { ...layer, x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  }
  const { x, y, w, h } = bounds(layer);
  const sx = grip.endsWith("e") ? 1 : -1,
    sy = grip.startsWith("s") ? 1 : -1;
  const anchor = { x: sx === 1 ? x : x + w, y: sy === 1 ? y : y + h };
  const angle = layer.angle ?? 0;
  const local = rotate(p, mid, -angle);
  let width = Math.max(1, Math.round(sx * (local.x - anchor.x)));
  let height = Math.max(1, Math.round(sy * (local.y - anchor.y)));
  let stroke = layer.stroke;
  const text = layer.kind === "Text" || layer.kind === "Callout";
  if (shift || text || layer.kind === "Step" || layer.kind === "Emoji" || layer.kind === "Magnifier") {
    const ratio = Math.max(width / Math.max(w, 1), height / Math.max(h, 1));
    if (text) {
      stroke = Math.max(1, Math.min(60, Math.round(layer.stroke * ratio)));
      width = Math.round((w * stroke) / layer.stroke);
      height = Math.round((h * stroke) / layer.stroke);
    } else {
      width = Math.max(1, Math.round(w * ratio));
      height = Math.max(1, Math.round(h * ratio));
    }
  }
  const next = rotate({ x: anchor.x + (sx * width) / 2, y: anchor.y + (sy * height) / 2 }, mid, angle);
  return {
    ...layer,
    x: Math.round(next.x - width / 2),
    y: Math.round(next.y - height / 2),
    w: width,
    h: height,
    stroke,
  };
}

function snapAxis(start: number, size: number, targets: number[], threshold: number) {
  let distance = Infinity,
    guide: number | undefined;
  for (const key of [start, start + size / 2, start + size]) {
    for (const t of targets) {
      if (Math.abs(t - key) < Math.abs(distance) && Math.abs(t - key) <= threshold) {
        distance = t - key;
        guide = t;
      }
    }
  }
  return { delta: guide === undefined ? 0 : Math.round(distance), guide };
}

export function translate(layers: Layer[], indices: number[], delta: Point, frame: Box, threshold = 0) {
  const selected = new Set(indices);
  const box = enclosing(indices.map((i) => layers[i]));
  const targets = [frame, ...layers.filter((l, i) => !l.hidden && !selected.has(i)).map(extent)];
  const sx = snapAxis(
    box.x + delta.x,
    box.w,
    targets.flatMap((r) => [r.x, r.x + r.w / 2, r.x + r.w]),
    threshold,
  );
  const sy = snapAxis(
    box.y + delta.y,
    box.h,
    targets.flatMap((r) => [r.y, r.y + r.h / 2, r.y + r.h]),
    threshold,
  );
  const dx = delta.x + sx.delta,
    dy = delta.y + sy.delta;
  const next = layers.map((l, i) => (selected.has(i) && !l.locked ? { ...l, x: l.x + dx, y: l.y + dy } : l));
  return { layers: next, guides: threshold ? { x: sx.guide, y: sy.guide } : {} };
}

export function pickGroup(layers: Layer[], index: number) {
  const id = layers[index]?.group;
  return id ? layers.flatMap((item, i) => (item.group === id ? [i] : [])) : [index];
}
export function toggleSelection(layers: Layer[], active: number[], index: number, add: boolean) {
  if (index < 0) return [];
  const group = pickGroup(layers, index);
  if (!add) return group;
  return active.includes(index) ? active.filter((i) => !group.includes(i)) : [...active, ...group];
}

export function arrange(
  layers: Layer[],
  indices: number[],
  axis: "x" | "y",
  mode: "start" | "center" | "end" | "space",
) {
  const size = axis === "x" ? "w" : "h";
  const items = indices.map((i) => ({ i, ...extent(layers[i]) })).sort((a, b) => a[axis] - b[axis]);
  const box = enclosing(indices.map((i) => layers[i]));
  const next = [...layers];
  let cursor = box[axis];
  const gap = (box[size] - items.reduce((n, item) => n + item[size], 0)) / (items.length - 1);
  for (const item of items) {
    const offset = mode === "start" ? 0 : mode === "center" ? 0.5 : 1;
    const goal = mode === "space" ? cursor : box[axis] + (box[size] - item[size]) * offset;
    next[item.i] = { ...next[item.i], [axis]: next[item.i][axis] + Math.round(goal - item[axis]) };
    cursor += item[size] + gap;
  }
  return next;
}
