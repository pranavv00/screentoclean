import { interpolateZoom, type ZoomKeyframe } from "./autoZoom";

export type Clip = {
  start: number;
  end: number | null;
  points: ZoomKeyframe[];
};
export const fullClip: Clip = { start: 0, end: null, points: [] };

export function zoomAt(clip: Clip, automatic: ZoomKeyframe[] | undefined, time: number) {
  if (!clip.points.length) return automatic?.length ? interpolateZoom(automatic, time) : undefined;
  const focus = interpolateZoom(clip.points, time);
  const first = clip.points[0].time;
  const last = clip.points[clip.points.length - 1].time;
  const distance = Math.max(first - time, time - last, 0);
  const strength = (1 + Math.cos(Math.PI * Math.min(1, distance / 0.6))) / 2;
  return { ...focus, scale: 1 + (focus.scale - 1) * strength };
}
