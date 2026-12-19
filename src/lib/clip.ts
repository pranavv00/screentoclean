import { interpolateZoom, type ZoomKeyframe } from "./autoZoom";

export const SPEEDS = [0.5, 1, 1.5, 2, 3] as const;
export type Speed = (typeof SPEEDS)[number];

/** A half-open span of source time, in seconds. */
export type Span = { from: number; to: number };
export type Caption = Span & { id: string; text: string; position: "top" | "bottom" };

export type Clip = {
  start: number;
  end: number | null;
  points: ZoomKeyframe[];
  /** Playback speed; absent in projects saved before speed existed. Zoom points stay in source time. */
  speed?: Speed;
  /** Removed spans of source time, sorted, merged and inside the trim. Absent in older projects. */
  cuts?: Span[];
  /** Captions in source time. Absent in older projects. */
  captions?: Caption[];
};
// `cuts` and `captions` stay out of the defaults so backups saved before they existed still match its shape.
export const fullClip: Clip = { start: 0, end: null, points: [], speed: 1 };
export const speedOf = (clip: Clip): Speed => clip.speed ?? 1;
export const captionsOf = (clip: Clip): Caption[] => clip.captions ?? [];

/** Clamp spans into [start, end], drop empty ones, sort, and merge overlapping or touching spans. */
export function mergeSpans(spans: Span[], start: number, end: number): Span[] {
  const merged: Span[] = [];
  const clamped = spans
    .map(({ from, to }) => ({ from: Math.max(start, Math.min(from, to)), to: Math.min(end, Math.max(from, to)) }))
    .filter(({ from, to }) => to - from > 1e-6)
    .sort((a, b) => a.from - b.from);
  for (const span of clamped) {
    const last = merged[merged.length - 1];
    if (last && span.from <= last.to + 1e-6) last.to = Math.max(last.to, span.to);
    else merged.push({ ...span });
  }
  return merged;
}

/** The trim's end once the media's duration is known. */
export const endOf = (clip: Clip, duration: number) => Math.min(clip.end ?? duration, duration);

/** The spans of source time that play, in order. */
export function keptSegments(clip: Clip, duration: number): Span[] {
  const end = endOf(clip, duration);
  const kept: Span[] = [];
  let from = clip.start;
  for (const cut of mergeSpans(clip.cuts ?? [], clip.start, end)) {
    if (cut.from > from) kept.push({ from, to: cut.from });
    from = cut.to;
  }
  if (end > from) kept.push({ from, to: end });
  return kept;
}

const lengthOf = (spans: Span[]) => spans.reduce((sum, { from, to }) => sum + to - from, 0);

/** Seconds of exported video: kept source time divided by speed. */
export const outputDuration = (clip: Clip, duration: number) =>
  lengthOf(keptSegments(clip, duration)) / speedOf(clip);

/** Source time shown at `output` seconds into the export; clamps to the kept range. */
export function toSource(clip: Clip, duration: number, output: number): number {
  const kept = keptSegments(clip, duration);
  if (!kept.length) return clip.start;
  let remaining = Math.max(0, output) * speedOf(clip);
  for (const { from, to } of kept) {
    if (remaining < to - from) return from + remaining;
    remaining -= to - from;
  }
  return kept[kept.length - 1].to;
}

/** Output time at which `source` plays; a time inside a cut maps to where the cut resumes. */
export function toOutput(clip: Clip, duration: number, source: number): number {
  let played = 0;
  for (const { from, to } of keptSegments(clip, duration)) {
    if (source < from) break;
    played += Math.min(source, to) - from;
  }
  return played / speedOf(clip);
}

/** The next source time that plays at or after `source`, or null once the kept range is over. */
export function nextPlayable(kept: Span[], source: number): number | null {
  for (const { from, to } of kept) {
    if (source < from) return from;
    if (source < to) return source;
  }
  return null;
}

export function zoomAt(clip: Clip, automatic: ZoomKeyframe[] | undefined, time: number) {
  if (!clip.points.length) return automatic?.length ? interpolateZoom(automatic, time) : undefined;
  const focus = interpolateZoom(clip.points, time);
  const first = clip.points[0].time;
  const last = clip.points[clip.points.length - 1].time;
  const distance = Math.max(first - time, time - last, 0);
  const strength = (1 + Math.cos(Math.PI * Math.min(1, distance / 0.6))) / 2;
  return { ...focus, scale: 1 + (focus.scale - 1) * strength };
}
