import { useEffectEvent, useEffect, useState, type RefObject } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import { fullClip, SPEEDS, speedOf, type Clip, type Speed } from "@/lib/clip";
import { Pause, Play, Plus, Trash2 } from "lucide-react";
import type { ZoomKeyframe } from "@/lib/autoZoom";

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
      if (
        videoPlaying &&
        (video.currentTime < clip.start - 0.01 || (clip.end !== null && video.currentTime >= clip.end))
      ) {
        if (video.currentTime < clip.start || videoLoop) seekDuringPlayback(clip.start);
        else {
          setVideoPlaying(false);
          seekDuringPlayback(clip.end!);
        }
      } else setTime(video.currentTime);
    }
    function ended() {
      if (!videoLoop) setVideoPlaying(false);
    }
    const monitor =
      clip.end !== null && videoPlaying
        ? window.setInterval(() => {
            if (video.currentTime >= clip.end!) tick();
          }, 32)
        : undefined;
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

  return (
    <section aria-label="Clip timeline" hidden={hidden} className="clip-timeline">
      <div>
        <button
          title={videoPlaying ? "Pause clip" : "Play clip"}
          onClick={() => {
            if (!videoPlaying && (time >= end || time < clip.start)) seek(clip.start);
            setVideoPlaying(!videoPlaying);
          }}
        >
          {videoPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <span>{time.toFixed(2)}s</span>
        <input
          type="range"
          aria-label="Playhead"
          className="flex-1 min-w-0"
          min={0}
          max={duration}
          step={0.01}
          value={time}
          disabled={!duration}
          onChange={(e) => {
            setVideoPlaying(false);
            seek(+e.target.value);
          }}
        />
        <span>{duration ? duration.toFixed(2) + "s" : "Loading duration"}</span>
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
            <label title={`Exports ${((end - clip.start) / speed).toFixed(2)}s long`}>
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
