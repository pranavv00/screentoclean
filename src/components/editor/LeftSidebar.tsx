"use client";

import { useState } from "react";
import {
  AppWindow,
  ChevronDown,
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
import { IDENTITY_TRANSFORM, useEditorStore, type WatermarkPosition } from "@/store/useEditorStore";
import { type AudioSource, startScreenRecording, stopScreenRecording } from "@/lib/screenRecorder";
import { generateCursorZoomKeyframes } from "@/lib/autoZoom";
import { CanvasSize, ImageAdjustments } from "./ImageAdjustments";
import styles from "./Inspector.module.css";
import { socialSizes } from "@/data/sizes";

const ratios = ["auto", "16/9", "1/1", "4/3", "9/16"] as const;
const frames = [
  ["none", "None", Square],
  ["mac", "macOS", Monitor],
  ["mac-light", "macOS Light", Monitor],
  ["windows", "Windows", AppWindow],
  ["windows-light", "Windows Light", AppWindow],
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

const positions: [WatermarkPosition, string][] = [
  ["tl", "Top left"],
  ["tr", "Top right"],
  ["bl", "Bottom left"],
  ["bc", "Bottom center"],
  ["br", "Bottom right"],
];

/** Collapsed controls stay out of the DOM so the panel stays short. */
function Disclosure({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <button className="w-full justify-between!" aria-expanded={open} onClick={() => setOpen(!open)}>
        {title} <ChevronDown size={14} style={{ transform: open ? "rotate(180deg)" : undefined }} />
      </button>
      {open && <div className="mt-2 space-y-2">{children}</div>}
    </section>
  );
}

function StyleDetails() {
  const watermark = useEditorStore((state) => state.watermark);
  const border = useEditorStore((state) => state.border);
  const shadowStyle = useEditorStore((state) => state.shadowStyle);
  const deviceMockup = useEditorStore((state) => state.deviceMockup);
  const transform = useEditorStore((state) => state.transform);
  const { setWatermark, setBorder, setShadowStyle, setTransform } = useEditorStore.getState();
  const placement = [
    { key: "scale", label: "Card scale", min: 0.5, max: 1.2, step: 0.01, unit: "×" },
    { key: "rotate", label: "Rotate", min: -15, max: 15, step: 1, unit: "°" },
    { key: "x", label: "Horizontal offset", min: -30, max: 30, step: 1, unit: "%" },
    { key: "y", label: "Vertical offset", min: -30, max: 30, step: 1, unit: "%" },
  ] as const;
  const mark = watermark ?? {
    text: "",
    position: "br" as const,
    color: "#ffffff",
    size: 18,
  };
  const updateMark = (next: Partial<typeof mark>) => setWatermark({ ...mark, ...next });

  return (
    <>
      <Disclosure title="Shadow">
        <label className={styles.row}>
          Color
          <input
            type="color"
            aria-label="Shadow color"
            value={shadowStyle.color}
            onChange={(event) => setShadowStyle({ ...shadowStyle, color: event.target.value })}
          />
        </label>
        <label className="block">
          Vertical offset · {shadowStyle.offsetY}px
          <input
            type="range"
            aria-label="Shadow offset"
            min={-40}
            max={80}
            className="block w-full"
            value={shadowStyle.offsetY}
            onChange={(event) =>
              setShadowStyle({
                ...shadowStyle,
                offsetY: event.currentTarget.valueAsNumber,
              })
            }
          />
        </label>
      </Disclosure>
      {deviceMockup === "none" && (
        <Disclosure title="Position">
          {placement.map(({ key, label, min, max, step, unit }) => (
            <label key={key} className="block">
              {label} · {transform[key]}
              {unit}
              <input
                type="range"
                aria-label={label}
                min={min}
                max={max}
                step={step}
                className="block w-full"
                value={transform[key]}
                onChange={(event) => setTransform({ ...transform, [key]: event.currentTarget.valueAsNumber })}
              />
            </label>
          ))}
          <button onClick={() => setTransform(IDENTITY_TRANSFORM)}>Reset position</button>
        </Disclosure>
      )}
      {deviceMockup === "none" && (
        <Disclosure title="Border">
          <label className={styles.row}>
            Color
            <input
              type="color"
              aria-label="Border color"
              value={border.color}
              onChange={(event) => setBorder({ ...border, color: event.target.value })}
            />
          </label>
          <label className="block">
            Width · {border.width}px
            <input
              type="range"
              aria-label="Border width"
              min={0}
              max={24}
              className="block w-full"
              value={border.width}
              onChange={(event) =>
                setBorder({
                  ...border,
                  width: event.currentTarget.valueAsNumber,
                })
              }
            />
          </label>
        </Disclosure>
      )}
      <Disclosure title="Watermark">
        <input
          type="text"
          aria-label="Watermark text"
          placeholder="@yourhandle or caption"
          className="w-full"
          maxLength={80}
          value={mark.text}
          onChange={(event) => updateMark({ text: event.target.value })}
        />
        <label className={styles.row}>
          Position
          <select
            aria-label="Watermark position"
            value={mark.position}
            onChange={(event) => updateMark({ position: event.target.value as WatermarkPosition })}
          >
            {positions.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.row}>
          Color
          <input
            type="color"
            aria-label="Watermark color"
            value={mark.color}
            onChange={(event) => updateMark({ color: event.target.value })}
          />
        </label>
        <label className="block">
          Size · {mark.size}px
          <input
            type="range"
            aria-label="Watermark size"
            min={10}
            max={64}
            className="block w-full"
            value={mark.size}
            onChange={(event) => updateMark({ size: event.currentTarget.valueAsNumber })}
          />
        </label>
      </Disclosure>
    </>
  );
}

export default function LeftSidebar({ edit }: { edit: () => void }) {
  const image = useEditorStore((state) => state.image);
  const isScreenRecording = useEditorStore((state) => state.isScreenRecording);
  const browserFrame = useEditorStore((state) => state.browserFrame);
  const aspectRatio = useEditorStore((state) => state.aspectRatio);
  const deviceMockup = useEditorStore((state) => state.deviceMockup);
  const frameTitle = useEditorStore((state) => state.frameTitle);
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
        {browserFrame !== "none" && browserFrame !== "arc" && (
          <input
            type="text"
            aria-label="Frame title"
            placeholder="URL or title (optional)"
            className="mt-2 w-full"
            maxLength={120}
            value={frameTitle}
            onChange={(event) => useEditorStore.getState().setFrameTitle(event.target.value)}
          />
        )}
      </section>
      <StyleDetails />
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
