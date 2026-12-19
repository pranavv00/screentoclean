import { useEffectEvent, useEffect, useState, type RefObject } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import {
  captionsOf,
  fullClip,
  keptSegments,
  mergeSpans,
  nextPlayable,
  outputDuration,
  SPEEDS,
  speedOf,
  toOutput,
  toSource,
  type Caption,
  type Clip,
  type Span,
  type Speed,
} from "@/lib/clip";
import { parseSrt, toSrt } from "@/lib/captions";
import { Pause, Play, Plus, Scissors, Trash2 } from "lucide-react";
import type { ZoomKeyframe } from "@/lib/autoZoom";

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLInputElement && target.type !== "range"));

export default function Timeline({
  media,
  hidden,
}: {
  media: RefObject<HTMLVideoElement | null>;
  hidden: boolean;
}) {
  const { clip, videoPlaying, setVideoPlaying, videoLoop, deviceMockup } = useEditorStore();
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [selected, select] = useState(0);
  const point = clip.points[selected];
  const end = clip.end ?? duration;
  const speed = speedOf(clip);
  const update = (patch: Partial<Clip>) => useEditorStore.setState({ clip: { ...clip, ...patch } });
  const cuts = clip.cuts ?? [];
  const captions = captionsOf(clip);
  // Timeline time is source time with the cuts collapsed, so the playhead never lands inside a cut.
  const collapsed: Clip = { ...fullClip, cuts };
  const toTimeline = (source: number) => toOutput(collapsed, duration, source);
  const fromTimeline = (at: number) => toSource(collapsed, duration, at);
  const span = duration ? toTimeline(duration) : 0;
  const kept = duration ? keptSegments(clip, duration) : [];
  // Splits only mark where segments divide; deleting a segment turns it into a cut.
  const [splits, setSplits] = useState<number[]>([]);
  const segments = kept.flatMap(({ from, to }) => {
    const marks = [from, ...splits.filter((at) => at > from + 0.01 && at < to - 0.01), to];
    return marks.slice(1).map((at, i): Span => ({ from: marks[i], to: at }));
  });
  const [segment, selectSegment] = useState<number | null>(null);
  const chosen = segment === null ? undefined : segments[segment];
  const [srtError, setSrtError] = useState("");
  function setCuts(next: Span[]) {
    update({ cuts: mergeSpans(next, clip.start, end) });
    selectSegment(null);
  }
  function deleteSegment() {
    if (!chosen || segments.length < 2) return;
    setVideoPlaying(false);
    setCuts([...cuts, chosen]);
    const after = nextPlayable(keptSegments({ ...clip, cuts: [...cuts, chosen] }, duration), chosen.to);
    seek(after ?? clip.start);
  }
  function split() {
    if (kept.some(({ from, to }) => time > from + 0.01 && time < to - 0.01)) setSplits([...splits, time]);
  }
  const setCaptions = (next: Caption[]) => update({ captions: next });
  const editCaption = (id: string, patch: Partial<Caption>) =>
    setCaptions(captions.map((caption) => (caption.id === id ? { ...caption, ...patch } : caption)));
  function seek(to: number) {
    media.current
      ?.closest("#screenshot-preview")
      ?.querySelectorAll("video")
      .forEach((el) => {
        el.currentTime = to;
      });
    setTime(to);
  }
  const seekDuringPlayback = useEffectEvent(seek);
  function edit(patch: Partial<ZoomKeyframe>) {
    const changed = { ...point, ...patch };
    const points = clip.points
      .map((item) => (item === point ? changed : item))
      .sort((a, b) => a.time - b.time);
    update({ points });
    select(points.indexOf(changed));
  }

  useEffect(() => {
    media.current
      ?.closest("#screenshot-preview")
      ?.querySelectorAll("video")
      .forEach((el) => {
        el.defaultPlaybackRate = el.playbackRate = speed;
      });
  }, [media, speed, deviceMockup]);

  useEffect(() => {
    const video = media.current;
    if (!video) return;
    function syncDuration() {
      if (!video) return;
      if (Number.isFinite(video.duration)) setDuration(video.duration);
      else if (video.buffered.length) setDuration(video.buffered.end(video.buffered.length - 1));
    }
    function tick() {
      if (!video) return;
      syncDuration();
      const total = Number.isFinite(video.duration) ? video.duration : Infinity;
      const playing = keptSegments(clip, total);
      const next = nextPlayable(playing, video.currentTime);
      if (videoPlaying && (video.currentTime < clip.start - 0.01 || next === null)) {
        if (video.currentTime < clip.start || videoLoop) seekDuringPlayback(playing[0]?.from ?? clip.start);
        else {
          setVideoPlaying(false);
          seekDuringPlayback(playing[playing.length - 1]?.to ?? clip.start);
        }
      } else if (videoPlaying && next !== null && next > video.currentTime + 0.001) seekDuringPlayback(next);
      else setTime(video.currentTime);
    }
    function ended() {
      if (!videoLoop) setVideoPlaying(false);
    }
    const monitor =
      (clip.end !== null || clip.cuts?.length) && videoPlaying ? window.setInterval(tick, 16) : undefined;
    video.addEventListener("durationchange", syncDuration);
    video.addEventListener("timeupdate", tick);
    video.addEventListener("ended", ended);
    const start = requestAnimationFrame(tick);
    return () => {
      clearInterval(monitor);
      cancelAnimationFrame(start);
      video.removeEventListener("durationchange", syncDuration);
      video.removeEventListener("timeupdate", tick);
      video.removeEventListener("ended", ended);
    };
  }, [clip, media, videoPlaying, videoLoop, setVideoPlaying, deviceMockup]);

  const togglePlay = () => {
    const last = kept[kept.length - 1]?.to ?? end;
    if (!videoPlaying && (time >= last - 0.01 || time < clip.start)) seek(kept[0]?.from ?? clip.start);
    setVideoPlaying(!videoPlaying);
  };
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (hidden || !duration || event.metaKey || event.ctrlKey || event.altKey || typing(event.target)) return;
    if (document.querySelector("dialog[open]")) return;
    const step = event.shiftKey ? 1 : 1 / 30;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const actions: Record<string, () => void> = {
      " ": togglePlay,
      ArrowLeft: () => {
        setVideoPlaying(false);
        seek(fromTimeline(Math.max(0, toTimeline(time) - step)));
      },
      ArrowRight: () => {
        setVideoPlaying(false);
        seek(fromTimeline(Math.min(span, toTimeline(time) + step)));
      },
      i: () => time < end - 0.1 && update({ start: time }),
      o: () => time > clip.start + 0.1 && update({ end: time }),
      s: split,
      Delete: deleteSegment,
      Backspace: deleteSegment,
    };
    const action = actions[key];
    if (!action) return;
    if ((key === "Delete" || key === "Backspace") && !chosen) return;
    event.preventDefault();
    action();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  /** Drag a caption end along the track; `edge` picks which end moves. */
  function dragCaption(event: React.PointerEvent, caption: Caption, edge: "from" | "to") {
    event.preventDefault();
    event.stopPropagation();
    const track = (event.currentTarget as HTMLElement).closest<HTMLElement>("[data-track]")!;
    const move = (e: PointerEvent) => {
      const box = track.getBoundingClientRect();
      const at = fromTimeline((Math.min(Math.max(e.clientX - box.left, 0), box.width) / box.width) * span);
      if (edge === "from") editCaption(caption.id, { from: Math.min(at, caption.to - 0.1) });
      else editCaption(caption.id, { to: Math.max(at, caption.from + 0.1) });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }
  const percent = (source: number) => `${(100 * toTimeline(source)) / (span || 1)}%`;
  const track = { display: "block", position: "relative", height: 22, marginTop: 6 } as const;

  return (
    <section aria-label="Clip timeline" hidden={hidden} className="clip-timeline">
      <div>
        <button
          title={videoPlaying ? "Pause clip" : "Play clip"}
          onClick={togglePlay}
        >
          {videoPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <span>{time.toFixed(2)}s</span>
        <input
          type="range"
          aria-label="Playhead"
          className="flex-1 min-w-0"
          min={0}
          max={span}
          step={0.01}
          value={toTimeline(time)}
          disabled={!duration}
          onChange={(e) => {
            setVideoPlaying(false);
            seek(fromTimeline(+e.target.value));
          }}
        />
        <span>{duration ? span.toFixed(2) + "s" : "Loading duration"}</span>
      </div>
      {duration > 0 && (
        <>
          <div>
            <button disabled={time >= end - 0.1} onClick={() => update({ start: time })}>
              Set in
            </button>
            <span>
              {clip.start.toFixed(2)}s to {end.toFixed(2)}s
            </span>
            <button disabled={time <= clip.start + 0.1} onClick={() => update({ end: time })}>
              Set out
            </button>
            <button disabled={!clip.start && !clip.end} onClick={() => update({ start: 0, end: null })}>
              Reset trim
            </button>
            <label title={`Exports ${outputDuration(clip, duration).toFixed(2)}s long`}>
              Speed
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => update({ speed: Number(e.target.value) as Speed })}
              >
                {SPEEDS.map((value) => (
                  <option key={value} value={value}>
                    {value}×
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={clip.points.some((item) => Math.abs(item.time - time) < 0.02)}
              onClick={() => {
                setVideoPlaying(false);
                const added = { time, centerX: 0.5, centerY: 0.5, scale: 1.4 };
                const points = [...clip.points, added].sort((a, b) => a.time - b.time);
                update({ points });
                select(points.indexOf(added));
              }}
            >
              <Plus size={12} />
              Zoom point
            </button>
          </div>
          <div>
            <button title="Split at playhead (S)" onClick={split}>
              <Scissors size={12} />
              Split
            </button>
            <button disabled={!chosen || segments.length < 2} onClick={deleteSegment}>
              Delete segment
            </button>
            <button disabled={!cuts.length} onClick={() => setCuts([])}>
              Reset cuts
            </button>
            <span>Exports {outputDuration(clip, duration).toFixed(2)}s</span>
          </div>
          <div data-track aria-label="Segments" role="group" style={track}>
            {segments.map((item, index) => (
              <button
                key={`${item.from}-${item.to}`}
                aria-label={`Segment ${item.from.toFixed(2)}s to ${item.to.toFixed(2)}s`}
                aria-pressed={segment === index}
                onClick={() => {
                  selectSegment(segment === index ? null : index);
                  setVideoPlaying(false);
                  seek(item.from);
                }}
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  padding: 0,
                  left: percent(item.from),
                  width: `calc(${(100 * (item.to - item.from)) / (span || 1)}% - 2px)`,
                }}
              />
            ))}
            {cuts.map((cut) => (
              <button
                key={`cut-${cut.from}`}
                title={`Restore ${cut.from.toFixed(2)}s to ${cut.to.toFixed(2)}s`}
                aria-label={`Restore cut ${cut.from.toFixed(2)}s to ${cut.to.toFixed(2)}s`}
                onClick={() => setCuts(cuts.filter((item) => item !== cut))}
                style={{
                  position: "absolute",
                  top: -2,
                  bottom: -2,
                  width: 8,
                  padding: 0,
                  left: `calc(${percent(cut.from)} - 5px)`,
                  background: "#e5484d",
                }}
              />
            ))}
            <span
              aria-hidden
              style={{
                position: "absolute",
                top: -3,
                bottom: -3,
                width: 2,
                left: percent(time),
                background: "white",
                pointerEvents: "none",
              }}
            />
          </div>
          <div>
            <button
              onClick={() => {
                const from = Math.min(time, end - 0.1);
                setCaptions([
                  ...captions,
                  { id: crypto.randomUUID(), from, to: Math.min(from + 2, end), text: "Caption", position: "bottom" },
                ]);
              }}
            >
              <Plus size={12} />
              Caption
            </button>
            <label>
              Import SRT
              <input
                type="file"
                accept=".srt,application/x-subrip,text/plain"
                aria-label="Import SRT"
                style={{ width: 0, height: 0, opacity: 0 }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  const parsed = parseSrt(await file.text());
                  setSrtError(typeof parsed === "string" ? parsed : "");
                  if (typeof parsed !== "string") setCaptions([...captions, ...parsed]);
                }}
              />
            </label>
            <button
              disabled={!captions.length}
              onClick={() => {
                const link = document.createElement("a");
                link.href = URL.createObjectURL(new Blob([toSrt(captions)], { type: "application/x-subrip" }));
                link.download = "captions.srt";
                link.click();
                setTimeout(() => URL.revokeObjectURL(link.href), 1000);
              }}
            >
              Download SRT
            </button>
            {srtError && <span role="alert">{srtError}</span>}
          </div>
          {captions.length > 0 && (
            <div data-track aria-label="Captions" role="group" style={track}>
              {captions.map((caption) => (
                <span
                  key={caption.id}
                  title={caption.text}
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: percent(caption.from),
                    width: `calc(${percent(caption.to)} - ${percent(caption.from)})`,
                    background: "var(--accent)",
                    opacity: 0.6,
                    borderRadius: 4,
                  }}
                >
                  {(["from", "to"] as const).map((edge) => (
                    <span
                      key={edge}
                      aria-label={`Drag caption ${edge === "from" ? "start" : "end"}`}
                      onPointerDown={(e) => dragCaption(e, caption, edge)}
                      style={{
                        position: "absolute",
                        top: 0,
                        bottom: 0,
                        width: 6,
                        cursor: "ew-resize",
                        background: "white",
                        [edge === "from" ? "left" : "right"]: 0,
                      }}
                    />
                  ))}
                </span>
              ))}
            </div>
          )}
          {captions.map((caption) => (
            <div key={caption.id}>
              <input
                aria-label="Caption text"
                style={{ width: 200 }}
                value={caption.text}
                onChange={(e) => editCaption(caption.id, { text: e.target.value })}
              />
              <span>
                {caption.from.toFixed(2)}s to {caption.to.toFixed(2)}s
              </span>
              <select
                aria-label="Caption position"
                value={caption.position}
                onChange={(e) => editCaption(caption.id, { position: e.target.value as Caption["position"] })}
              >
                <option value="bottom">Bottom</option>
                <option value="top">Top</option>
              </select>
              <button
                title="Remove caption"
                onClick={() => setCaptions(captions.filter((item) => item.id !== caption.id))}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {clip.points.length > 0 && (
            <div>
              <button
                onClick={() => {
                  update({ points: fullClip.points });
                  select(0);
                }}
              >
                Clear manual zoom
              </button>
              {clip.points.map((item, index) => (
                <button
                  key={index}
                  aria-pressed={point === item}
                  onClick={() => {
                    select(index);
                    setVideoPlaying(false);
                    seek(item.time);
                  }}
                >
                  {item.time.toFixed(2)}s
                </button>
              ))}
            </div>
          )}
          {point && (
            <div>
              <label>
                Zoom {point.scale.toFixed(1)}×
                <input
                  aria-label="Zoom strength"
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.1}
                  value={point.scale}
                  onChange={(e) => edit({ scale: +e.target.value })}
                />
              </label>
              {(["centerX", "centerY"] as const).map((key) => (
                <label key={key}>
                  {key.slice(-1)}
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={point[key]}
                    onChange={(e) => edit({ [key]: +e.target.value })}
                  />
                </label>
              ))}
              <button
                title="Remove zoom point"
                onClick={() => {
                  update({ points: clip.points.filter((item) => item !== point) });
                  select(0);
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
