import { useEffect, useRef, useState, type PointerEvent } from "react";
import { bounds, drawLayer, lineHeight, path, sceneOf, textFont, textLines, type Layer, type Box } from "@/lib/markup";
import {
  handles,
  inside,
  linear,
  resize,
  toggleSelection,
  translate,
  type Point,
  type Guides,
  type Grip,
} from "@/lib/selection";
import type { Finding } from "@/lib/redact";

export const tools = [
  "Select",
  "Redact",
  "Blur",
  "Pixelate",
  "Spotlight",
  "Magnifier",
  "Emoji",
  "Callout",
  "Arrow",
  "Line",
  "Box",
  "Ellipse",
  "Highlight",
  "Pen",
  "Step",
  "Text",
  "Measure",
  "Crop",
] as const;
export type Tool = (typeof tools)[number];

type Props = {
  source: HTMLImageElement;
  layers: Layer[];
  crop: Box | null;
  style: { color: string; stroke: number; text: string };
  tool: Tool;
  results: Finding[];
  selected: number[];
  select: (indices: number[]) => void;
  commit: (next: Layer[], area?: Box | null) => void;
};
type Gesture = { start: Point; end: Point; pointer: number } & (
  | { mode: "draw"; points: Point[] }
  | { mode: "move"; indices: number[] }
  | { mode: "resize"; index: number; grip: Grip }
);
type Draft = { layers: Layer[]; crop: Box | null; guides?: Guides };

function drawSelection(ctx: CanvasRenderingContext2D, l: Layer, unit: number, showHandles: boolean) {
  if (l.hidden) return;
  ctx.save();
  ctx.strokeStyle = l.locked ? "#7b8194" : "#375cff";
  ctx.lineWidth = 1.6 * unit;
  const corners = handles(l, unit);
  ctx.beginPath();
  if (linear(l)) {
    for (const p of path(l)) ctx.lineTo(p.x, p.y);
  } else {
    for (const p of corners.slice(0, 4)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    const turn = corners[4];
    if (turn && showHandles && !l.locked) {
      ctx.moveTo((corners[0].x + corners[1].x) / 2, (corners[0].y + corners[1].y) / 2);
      ctx.lineTo(turn.x, turn.y);
    }
  }
  ctx.stroke();
  if (showHandles && !l.locked) {
    for (const handle of corners) {
      ctx.beginPath();
      ctx.fillStyle = "#fff";
      if (handle.key === "turn") ctx.arc(handle.x, handle.y, 5 * unit, 0, 2 * Math.PI);
      else ctx.rect(handle.x - 4 * unit, handle.y - 4 * unit, 8 * unit, 8 * unit);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawReview(ctx: CanvasRenderingContext2D, results: Finding[]) {
  for (const [index, item] of results.entries()) {
    ctx.save();
    ctx.fillStyle = item.checked ? "#ffa60066" : "#99999933";
    ctx.fillRect(item.x, item.y, item.w, item.h);
    ctx.strokeStyle = item.checked ? "#ff8000" : "#999";
    ctx.lineWidth = 2;
    ctx.strokeRect(item.x, item.y, item.w, item.h);
    ctx.fillStyle = "#000";
    ctx.fillRect(item.x, item.y, 22, 22);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(String(index + 1), item.x + 3, item.y + 17);
    ctx.restore();
  }
}

/** Box of a text-bearing layer; a Callout pads its label by two strokes on every side. */
export function measureText(text: string, stroke: number, kind: Layer["kind"] = "Text", bold?: boolean) {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = textFont({ stroke, bold });
  const pad = kind === "Callout" ? stroke * 4 : 0;
  const lines = textLines(text);
  const width = Math.max(...lines.map((line) => ctx.measureText(line).width));
  const size = stroke * 5;
  return { w: Math.max(1, Math.ceil(width)) + pad, h: size + (lines.length - 1) * lineHeight(size) + pad };
}

function newLayer(
  kind: Layer["kind"],
  style: Props["style"],
  layers: Layer[],
  start: Point,
  end: Point,
  points: Point[],
  shift = false,
) {
  let item: Layer = {
    ...style,
    // Only text kinds keep the draft: any other layer would carry text the user deleted into saved projects.
    text: kind === "Text" || kind === "Callout" || kind === "Emoji" ? style.text : "",
    kind,
    ...start,
    w: end.x - start.x,
    h: end.y - start.y,
    locked: false,
    hidden: false,
    name: kind + " " + (layers.length + 1),
  };
  if (kind === "Text" || kind === "Callout") {
    if (!style.text.trim()) return;
    return { ...item, ...measureText(style.text, style.stroke, kind) };
  }
  if (kind === "Emoji") {
    const size = style.stroke * 8;
    return { ...item, x: start.x - size / 2, y: start.y - size / 2, w: size, h: size };
  }
  if (kind === "Step") {
    const n = 1 + Math.max(0, ...layers.filter((l) => l.kind === "Step").map((l) => Number(l.text) || 0));
    const radius = style.stroke * 4;
    return {
      ...item,
      name: "Step " + n,
      text: String(n),
      x: start.x - radius,
      y: start.y - radius,
      w: radius * 2,
      h: radius * 2,
    };
  }
  if (kind === "Pen") {
    const path = [start, ...points, end];
    let left = start.x,
      top = start.y,
      right = left,
      bottom = top;
    for (const p of path) {
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
    }
    const w = Math.max(1, right - left),
      h = Math.max(1, bottom - top);
    if (w === 1 && h === 1) return;
    return {
      ...item,
      x: left,
      y: top,
      w,
      h,
      points: path.map((p) => ({ x: (p.x - left) / w, y: (p.y - top) / h })),
    };
  }
  if (kind === "Measure" && shift) item.area = true;
  if (linear(item)) return Math.hypot(item.w, item.h) >= 2 ? item : undefined;
  if (!item.w || !item.h) return;
  item = { ...item, ...bounds(item) };
  return item;
}

export default function MarkupCanvas({
  source,
  layers,
  crop,
  style,
  tool,
  results,
  selected,
  select,
  commit,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [draft, setDraft] = useState<Draft>();
  const [unit, setUnit] = useState(1);
  const frame = crop ?? { x: 0, y: 0, w: source.width, h: source.height };
  const visible = draft?.layers ?? layers;
  const area = draft?.crop ?? crop;
  const guides = draft?.guides;
  useEffect(() => {
    const node = canvas.current!;
    const observer = new ResizeObserver(() => {
      if (node.clientWidth) setUnit(node.width / node.getBoundingClientRect().width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const id = requestAnimationFrame(() => {
      ctx.clearRect(0, 0, source.width, source.height);
      ctx.drawImage(source, 0, 0);
      const scene = sceneOf(source, visible);
      for (const item of visible) drawLayer(ctx, item, scene);
      drawReview(ctx, results);
      if (area) {
        ctx.fillStyle = "rgba(10,10,20,.65)";
        ctx.beginPath();
        ctx.rect(0, 0, source.width, source.height);
        ctx.rect(area.x, area.y, area.w, area.h);
        ctx.fill("evenodd");
      }
      if (guides) {
        ctx.fillStyle = "#f229aa";
        if (guides.x !== undefined) ctx.fillRect(guides.x, 0, unit, source.height);
        if (guides.y !== undefined) ctx.fillRect(0, guides.y, source.width, unit);
      }
      for (const index of selected)
        if (visible[index]) drawSelection(ctx, visible[index], unit, selected.length === 1);
    });
    return () => cancelAnimationFrame(id);
  }, [visible, area, results, source, selected, unit, guides]);

  function cancel() {
    gesture.current = null;
    setDraft(undefined);
  }
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (gesture.current && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cancel();
      }
    }
    document.addEventListener("keydown", escape, true);
    return () => document.removeEventListener("keydown", escape, true);
  }, []);

  function point(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - r.left) * source.width) / r.width),
      y: Math.round(((e.clientY - r.top) * source.height) / r.height),
    };
  }
  function gripAt(p: Point, tolerance: number) {
    const layer = layers[selected[0]];
    if (selected.length !== 1 || !layer || layer.locked || layer.hidden) return;
    return handles(layer, unit).find((h) => Math.hypot(p.x - h.x, p.y - h.y) <= tolerance * unit)?.key;
  }
  function hit(p: Point) {
    for (let i = layers.length - 1; i >= 0; i--)
      if (!layers[i].hidden && inside(layers[i], p, 3 * unit)) return i;
    return -1;
  }
  function begin(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    const start = point(e);
    const base = { start, end: start, pointer: e.pointerId };
    const grip = gripAt(start, e.pointerType === "touch" ? 15 : 8);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    if (grip) {
      gesture.current = { ...base, mode: "resize", index: selected[0], grip };
      return;
    }
    // Shift adds to the selection, except with Measure, where holding it draws a width × height measurement.
    if (tool === "Select" || (e.shiftKey && tool !== "Measure")) {
      const index = hit(start);
      const indices =
        selected.includes(index) && !e.shiftKey
          ? selected
          : toggleSelection(layers, selected, index, e.shiftKey);
      select(indices);
      if (!indices.includes(index) || indices.some((i) => layers[i].locked || layers[i].hidden)) return;
      gesture.current = { ...base, mode: "move", indices };
    } else {
      select([]);
      gesture.current = { ...base, mode: "draw", points: [] };
    }
  }
  function preview(e: PointerEvent<HTMLCanvasElement>, g: Gesture): Draft | undefined {
    const p = point(e);
    g.end = { x: Math.max(0, Math.min(source.width, p.x)), y: Math.max(0, Math.min(source.height, p.y)) };
    const { start, end } = g;
    if (g.mode === "draw") {
      if (tool === "Select") return;
      if (tool === "Crop") {
        const box = bounds({ ...start, w: end.x - start.x, h: end.y - start.y });
        if (box.w && box.h) return { layers, crop: box };
        return;
      }
      if (tool === "Pen") g.points.push(end);
      const item = newLayer(tool, style, layers, start, end, g.points, e.shiftKey);
      if (item) return { layers: [...layers, item], crop };
      return;
    }
    if (start.x === end.x && start.y === end.y) return;
    if (g.mode === "move")
      return {
        ...translate(
          layers,
          g.indices,
          { x: end.x - start.x, y: end.y - start.y },
          frame,
          e.altKey ? 0 : 5 * unit,
        ),
        crop,
      };
    const next = layers.slice();
    next[g.index] = resize(layers[g.index], g.grip, end, e.shiftKey);
    return { layers: next, crop };
  }

  return (
    <canvas
      ref={canvas}
      width={source.width}
      height={source.height}
      tabIndex={0}
      aria-label="Draw on screenshot"
      style={{ cursor: tool === "Select" ? "default" : "crosshair" }}
      onPointerDown={begin}
      onPointerMove={(e) => {
        const active = gesture.current;
        if (active?.pointer === e.pointerId) {
          setDraft(preview(e, active));
          return;
        }
        const p = point(e),
          grip = gripAt(p, 8);
        e.currentTarget.style.cursor =
          grip === "turn"
            ? "grab"
            : grip
              ? {
                  nw: "nwse-resize",
                  ne: "nesw-resize",
                  sw: "nesw-resize",
                  se: "nwse-resize",
                  start: "crosshair",
                  end: "crosshair",
                  bend: "move",
                }[grip]
              : tool === "Select"
                ? hit(p) >= 0
                  ? "move"
                  : "default"
                : "crosshair";
      }}
      onLostPointerCapture={cancel}
      onPointerCancel={cancel}
      onPointerUp={(e) => {
        const active = gesture.current;
        if (!active || active.pointer !== e.pointerId) return;
        const next = preview(e, active);
        cancel();
        if (!next) return;
        commit(next.layers, next.crop);
        if (next.layers.length > layers.length) select([layers.length]);
      }}
    />
  );
}
