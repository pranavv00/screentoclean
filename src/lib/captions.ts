import type { Caption } from "./clip";

/** Draw the captions showing at `time` (source seconds) over the whole canvas, in canvas pixels. */
export function drawCaptions(ctx: CanvasRenderingContext2D, captions: Caption[], time: number) {
  const active = captions.filter((caption) => caption.text.trim() && time >= caption.from && time < caption.to);
  if (!active.length) return;
  const { width, height } = ctx.canvas;
  const size = Math.max(10, Math.round(Math.min(width, height) * 0.05));
  const pad = size * 0.4;
  const lineHeight = size * 1.25;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const position of ["top", "bottom"] as const) {
    const text = active
      .filter((caption) => caption.position === position)
      .map((caption) => caption.text.trim())
      .join("\n");
    if (!text) continue;
    const lines = wrap(ctx, text, width * 0.8);
    const boxW = Math.max(...lines.map((line) => ctx.measureText(line).width)) + pad * 2;
    const boxH = lines.length * lineHeight + pad * 2;
    const margin = height * 0.05;
    const y = position === "top" ? margin : height - margin - boxH;
    ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
    ctx.beginPath();
    ctx.roundRect((width - boxW) / 2, y, boxW, boxH, size * 0.3);
    ctx.fill();
    ctx.fillStyle = "#fff";
    lines.forEach((line, i) => ctx.fillText(line, width / 2, y + pad + lineHeight * (i + 0.5)));
  }
  ctx.restore();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines;
}

const STAMP = /^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/;
const seconds = (stamp: string) => {
  const [, h, m, s, ms] = stamp.match(STAMP)!;
  return +h * 3600 + +m * 60 + +s + +ms.padEnd(3, "0") / 1000;
};

/** Parse SubRip text into bottom captions, or return a message saying why the file was refused. */
export function parseSrt(text: string): Caption[] | string {
  const blocks = text.replace(/^﻿/, "").replace(/\r/g, "").trim().split(/\n\s*\n/);
  if (!blocks[0]) return "This SRT file has no captions.";
  const captions: Caption[] = [];
  for (const [index, block] of blocks.entries()) {
    const lines = block.split("\n");
    if (/^\d+$/.test(lines[0].trim())) lines.shift();
    const [start, end] = (lines.shift() ?? "").split("-->").map((part) => part.trim());
    if (!start || !end || !STAMP.test(start) || !STAMP.test(end))
      return `Caption ${index + 1} has no valid "hh:mm:ss,ms --> hh:mm:ss,ms" line.`;
    const from = seconds(start);
    const to = seconds(end);
    if (to <= from) return `Caption ${index + 1} ends before it starts.`;
    const body = lines.join("\n").trim();
    if (!body) return `Caption ${index + 1} has no text.`;
    captions.push({ id: crypto.randomUUID(), from, to, text: body, position: "bottom" });
  }
  return captions;
}

const stamp = (time: number) => {
  const ms = Math.round(Math.max(0, time) * 1000);
  const pad = (value: number, size = 2) => String(value).padStart(size, "0");
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
};

export const toSrt = (captions: Caption[]) =>
  [...captions]
    .sort((a, b) => a.from - b.from)
    .map((caption, i) => `${i + 1}\n${stamp(caption.from)} --> ${stamp(caption.to)}\n${caption.text}\n`)
    .join("\n");
