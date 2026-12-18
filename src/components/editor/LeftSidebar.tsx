"use client";

import { useState } from "react";
import {
  AppWindow,
  Columns2,
  Layers,
  Monitor,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Smartphone,
  Square,
  Tablet,
  Video,
  Volume2,
  VolumeX,
  ZoomIn,
} from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import { type AudioSource, startScreenRecording, stopScreenRecording } from "@/lib/screenRecorder";
import { generateCursorZoomKeyframes } from "@/lib/autoZoom";
import { CanvasSize, ImageAdjustments } from "./ImageAdjustments";
import styles from "./Inspector.module.css";
import { socialSizes } from "@/data/sizes";

const ratios = ["auto", "16/9", "1/1", "4/3", "9/16"] as const;
const frames = [
  ["none", "None", Square],
  ["mac", "macOS", Monitor],
  ["windows", "Windows", AppWindow],
  ["arc", "Arc", Columns2],
] as const;
const devices = [
  ["none", "None", Square],
  ["iphone", "iPhone", Smartphone],
  ["ipad", "iPad", Tablet],
  ["two-iphones", "2 iPhones", Layers],
] as const;

type AdjustmentProps = {
  field: "padding" | "shadow" | "rounded";
  label: string;
  max: number;
  onChange: (value: number) => void;
};

function Adjustment({ field, label, max, onChange }: AdjustmentProps) {
  const value = useEditorStore((state) => state[field]);
  const initial = useEditorStore.getInitialState()[field];
  const [blank, setBlank] = useState(false);

  return (
    <div className={styles.adjustment}>
      <div className={styles.row}>
        <label htmlFor={field}>{label}</label>
        <button
          className={styles.reset}
          title={`Reset ${label} to ${initial}px`}
          aria-label={`Reset ${label}`}
          disabled={initial === value}
          onClick={() => onChange(initial)}
        >
          <RotateCcw size={13} />
        </button>
        <input
          type="number"
          min={0}
          max={max}
          inputMode="numeric"
          aria-label={`${label} in pixels`}
          value={blank ? "" : value}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => setBlank(false)}
          onChange={(event) => {
            const number = event.currentTarget.valueAsNumber;
            setBlank(Number.isNaN(number));
            if (Number.isFinite(number)) onChange(Math.max(0, Math.min(max, Math.round(number))));
          }}
        />
      </div>
      <input
        id={field}
        type="range"
        min={0}
        max={max}
        value={value}
        aria-valuetext={`${value} pixels`}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </div>
  );
}

function Capture() {
  const recording = useEditorStore((state) => state.isScreenRecording);
  const elapsed = useEditorStore((state) => state.screenRecordElapsed);
  const exporting = useEditorStore((state) => state.isRecording);
  const [audio, setAudio] = useState<AudioSource>("none");
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");

  async function toggle() {
    if (recording) {
      setWaiting(true);
      stopScreenRecording();
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia || !window.MediaRecorder?.isTypeSupported?.("video/webm")) {
      setError(
        "Screen capture requires a secure page and a browser that can record WebM. You can still import a video.",
      );
      return;
    }

    setError("");
    setWaiting(true);
    const editor = useEditorStore.getState();
    await startScreenRecording({
      audio,
      onStorageError() {
        setError("Recording available in this tab only. Export it before closing.");
      },
      onStart() {
        editor.setIsScreenRecording(true);
        editor.setScreenRecordElapsed(0);
        setWaiting(false);
      },
      onTick: editor.setScreenRecordElapsed,
      onStop(clip) {
        editor.setIsScreenRecording(false);
        setWaiting(false);
        editor.setImage(clip.blobUrl, true);
        if (!clip.cursorKeyframes.length) return;
        const keyframes = generateCursorZoomKeyframes(clip.cursorKeyframes, {
          zoomLevel: editor.autoZoomLevel,
          smoothing: 0.4,
        });
        if (keyframes.length) {
          editor.setAutoZoomKeyframes(keyframes);
          editor.setAutoZoomEnabled(true);
        }
      },
      onError(message) {
        editor.setIsScreenRecording(false);
        setWaiting(false);
        setError(message);
      },
    });
  }

  return (
    <section>
      <button
        id="record-action"
        className={styles.record}
        aria-pressed={recording}
        disabled={waiting || (exporting && !recording)}
        onClick={toggle}
      >
        {recording ? <Square size={14} fill="currentColor" /> : <Video size={16} />}
        {recording
          ? waiting
            ? "Finishing recording…"
            : `Stop Recording ${minutes}:${seconds}`
          : waiting
            ? "Choose a screen…"
            : "Record Screen"}
      </button>
      <label className={styles.row} style={{ marginTop: 12 }}>
        Audio
        <select
          value={audio}
          disabled={waiting || recording}
          onChange={(e) => setAudio(e.target.value as AudioSource)}
        >
          <option value="none">Off</option>
          <option value="shared">Shared audio</option>
          <option value="microphone">Microphone</option>
        </select>
      </label>
      <p>Recordings save in this browser.</p>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function Playback() {
  const {
    videoPlaying,
    setVideoPlaying,
    videoMuted,
    setVideoMuted,
    videoLoop,
    setVideoLoop,
    clip,
    autoZoomEnabled,
    setAutoZoomEnabled,
    autoZoomKeyframes,
    isAnalyzingZoom,
  } = useEditorStore();

  return (
    <section>
      <h2>Playback</h2>
      <p className="mb-2">
        {videoMuted ? "Unmute to include audio in export." : "Export includes source audio if present."}
      </p>
      <div className={styles.grid}>
        <button onClick={() => setVideoPlaying(!videoPlaying)} title={videoPlaying ? "Pause" : "Play"}>
          {videoPlaying ? <Pause /> : <Play />}
        </button>
        <button onClick={() => setVideoMuted(!videoMuted)} title={videoMuted ? "Unmute" : "Mute"}>
          {videoMuted ? <VolumeX /> : <Volume2 />}
        </button>
        <button onClick={() => setVideoLoop(!videoLoop)} title="Loop" aria-pressed={videoLoop}>
          <Repeat />
        </button>
        <button
          className="col-span-3"
          aria-pressed={autoZoomEnabled}
          disabled={!!clip.points.length || isAnalyzingZoom || !autoZoomKeyframes.length}
          onClick={() => setAutoZoomEnabled(!autoZoomEnabled)}
          title="Zoom follows estimated motion or cursor events captured on this page"
        >
          <ZoomIn />
          {clip.points.length
            ? "Manual zoom"
            : isAnalyzingZoom
              ? "Analyzing motion…"
              : autoZoomKeyframes.length
                ? "Auto Zoom"
                : "No zoom points"}
        </button>
      </div>
    </section>
  );
}

export default function LeftSidebar({ edit }: { edit: () => void }) {
  const image = useEditorStore((state) => state.image);
  const isScreenRecording = useEditorStore((state) => state.isScreenRecording);
  const browserFrame = useEditorStore((state) => state.browserFrame);
  const aspectRatio = useEditorStore((state) => state.aspectRatio);
  const deviceMockup = useEditorStore((state) => state.deviceMockup);
  const isVideo = useEditorStore((state) => state.isVideo);
  const { setPadding, setShadow, setRounded, setBrowserFrame, setAspectRatio, setDeviceMockup } =
    useEditorStore.getState();

  return (
    <aside aria-label="Adjustments" className={`${styles.panel} ${styles.left}`}>
      <Capture />
      {image && !isVideo && (
        <section>
          <button disabled={isScreenRecording} className="w-full" onClick={edit}>
            Crop, annotate &amp; redact
          </button>
          <ImageAdjustments />
        </section>
      )}
      {isVideo && <Playback />}
      <section>
        <h2>Aspect ratio</h2>
        {isVideo ? (
          <p>Video keeps its original ratio.</p>
        ) : (
          <div className={styles.ratios}>
            {ratios.map((ratio) => (
              <button key={ratio} onClick={() => setAspectRatio(ratio)} aria-pressed={aspectRatio === ratio}>
                {ratio === "auto" ? "Auto" : ratio.replace("/", ":")}
              </button>
            ))}
          </div>
        )}
        {!isVideo && (
          <label className={styles.row} style={{ marginTop: 8 }}>
            Sizes
            <select
              aria-label="Social size"
              value={socialSizes.some((size) => size.ratio === aspectRatio) ? aspectRatio : ""}
              onChange={(event) => {
                if (event.target.value) setAspectRatio(event.target.value as typeof aspectRatio);
              }}
            >
              <option value="">Choose a size…</option>
              {socialSizes.map(({ name, ratio }) => (
                <option key={ratio} value={ratio}>
                  {name} · {ratio.slice(7).replace("/", "×")}
                </option>
              ))}
            </select>
          </label>
        )}
        {!isVideo && <CanvasSize />}
      </section>
      <section>
        <h2 className={styles.row}>
          Layout <span>px</span>
        </h2>
        <Adjustment field="padding" label="Padding" max={120} onChange={setPadding} />
        <Adjustment field="shadow" label="Shadow Blur" max={100} onChange={setShadow} />
        {deviceMockup === "none" && (
          <Adjustment field="rounded" label="Roundness" max={40} onChange={setRounded} />
        )}
      </section>
      <section>
        <h2>Browser frame</h2>
        <div className={styles.pairs} role="group" aria-label="Browser frame">
          {frames.map(([id, label, Icon]) => (
            <button
              key={id}
              aria-pressed={browserFrame === id}
              onClick={() => {
                if (browserFrame !== id) setBrowserFrame(id);
              }}
            >
              <Icon /> {label}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>Device mockup</h2>
        <div className={styles.pairs} role="group" aria-label="Device mockup">
          {devices.map(([id, label, Icon]) => (
            <button
              key={id}
              aria-pressed={deviceMockup === id}
              onClick={() => {
                if (deviceMockup !== id) setDeviceMockup(id);
              }}
            >
              <Icon /> {label}
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
