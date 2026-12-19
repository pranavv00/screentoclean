"use client";

import { useState } from "react";
import {
  AppWindow,
  ChevronDown,
  Columns2,
  Laptop,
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
import {
  FLAT_TILT,
  IDENTITY_TRANSFORM,
  useEditorStore,
  type Headline,
  type LogoPosition,
  type Tilt,
  type WatermarkPosition,
} from "@/store/useEditorStore";
import BrandSwatches from "./BrandSwatches";
import { useBrandColors, writeBrandColors } from "@/lib/brandColors";
import { type AudioSource, startScreenRecording, stopScreenRecording } from "@/lib/screenRecorder";
import { generateCursorZoomKeyframes } from "@/lib/autoZoom";
import { CanvasSize, ImageAdjustments } from "./ImageAdjustments";
import styles from "./Inspector.module.css";
import { allSizes, sizeGroups } from "@/data/sizes";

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
  ["android", "Android", Smartphone],
  ["macbook", "Laptop", Laptop],
  ["monitor", "Monitor", Monitor],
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
        <BrandSwatches label="Shadow" onPick={(color) => setShadowStyle({ ...shadowStyle, color })} />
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
      {deviceMockup === "none" && <TiltControls />}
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
          <BrandSwatches label="Border" onPick={(color) => setBorder({ ...border, color })} />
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
      <HeadlineControls />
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
        <BrandSwatches label="Watermark" onPick={(color) => updateMark({ color })} />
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
      <BrandKit />
    </>
  );
}

const defaultHeadline: Headline = {
  title: "",
  subtitle: "",
  position: "top",
  align: "center",
  color: "#ffffff",
  size: 40,
  weight: 800,
};

function HeadlineControls() {
  const headline = useEditorStore((state) => state.headline);
  const current = headline ?? defaultHeadline;
  const update = (next: Partial<Headline>) => useEditorStore.getState().setHeadline({ ...current, ...next });
  return (
    <Disclosure title="Headline">
      <textarea
        aria-label="Headline title"
        placeholder="Title"
        className="w-full"
        rows={2}
        maxLength={160}
        value={current.title}
        onChange={(event) => update({ title: event.target.value })}
      />
      <input
        type="text"
        aria-label="Headline subtitle"
        placeholder="Sub-headline (optional)"
        className="w-full"
        maxLength={200}
        value={current.subtitle}
        onChange={(event) => update({ subtitle: event.target.value })}
      />
      <label className={styles.row}>
        Position
        <select
          aria-label="Headline position"
          value={current.position}
          onChange={(event) => update({ position: event.target.value as Headline["position"] })}
        >
          <option value="top">Above</option>
          <option value="bottom">Below</option>
        </select>
      </label>
      <label className={styles.row}>
        Align
        <select
          aria-label="Headline alignment"
          value={current.align}
          onChange={(event) => update({ align: event.target.value as Headline["align"] })}
        >
          <option value="center">Center</option>
          <option value="left">Left</option>
        </select>
      </label>
      <label className={styles.row}>
        Weight
        <select
          aria-label="Headline weight"
          value={current.weight}
          onChange={(event) => update({ weight: Number(event.target.value) as Headline["weight"] })}
        >
          <option value={800}>Heavy</option>
          <option value={600}>Semibold</option>
        </select>
      </label>
      <label className={styles.row}>
        Color
        <input
          type="color"
          aria-label="Headline color"
          value={current.color}
          onChange={(event) => update({ color: event.target.value })}
        />
      </label>
      <label className="block">
        Size · {current.size}px
        <input
          type="range"
          aria-label="Headline size"
          min={16}
          max={96}
          className="block w-full"
          value={current.size}
          onChange={(event) => update({ size: event.currentTarget.valueAsNumber })}
        />
      </label>
    </Disclosure>
  );
}

const tiltPresets: [string, Pick<Tilt, "x" | "y">][] = [
  ["Flat", { x: 0, y: 0 }],
  ["Left", { x: 0, y: -22 }],
  ["Right", { x: 0, y: 22 }],
  ["Up", { x: 22, y: 0 }],
  ["Isometric", { x: 24, y: -26 }],
];

function TiltControls() {
  const tilt = useEditorStore((state) => state.tilt);
  const { setTilt } = useEditorStore.getState();
  const sliders = [
    { key: "x", label: "Tilt vertical", min: -35, max: 35, step: 1, unit: "°" },
    { key: "y", label: "Tilt horizontal", min: -35, max: 35, step: 1, unit: "°" },
    { key: "perspective", label: "Perspective", min: 400, max: 3000, step: 50, unit: "px" },
  ] as const;
  return (
    <Disclosure title="3D tilt">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Tilt presets">
        {tiltPresets.map(([name, value]) => (
          <button
            key={name}
            aria-pressed={tilt.x === value.x && tilt.y === value.y}
            onClick={() => setTilt({ ...tilt, ...value })}
          >
            {name}
          </button>
        ))}
      </div>
      {sliders.map(({ key, label, min, max, step, unit }) => (
        <label key={key} className="block">
          {label} · {tilt[key]}
          {unit}
          <input
            type="range"
            aria-label={label}
            min={min}
            max={max}
            step={step}
            className="block w-full"
            value={tilt[key]}
            onChange={(event) => setTilt({ ...tilt, [key]: event.currentTarget.valueAsNumber })}
          />
        </label>
      ))}
      <button onClick={() => setTilt(FLAT_TILT)}>Reset tilt</button>
    </Disclosure>
  );
}

const MAX_LOGO_BYTES = 512 * 1024;
const logoPositions: [LogoPosition, string][] = [
  ["tl", "Top left"],
  ["tr", "Top right"],
  ["bl", "Bottom left"],
  ["br", "Bottom right"],
];

function BrandKit() {
  const logo = useEditorStore((state) => state.logo);
  const { setLogo } = useEditorStore.getState();
  const colors = useBrandColors();
  const [draft, setDraft] = useState("#6d5dfc");
  const [error, setError] = useState("");
  // The file input exists only while picking, so the page keeps a single file input.
  const pick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp,image/svg+xml";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > MAX_LOGO_BYTES) {
        setError("Choose a logo under 512 KB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const src = String(reader.result);
        const image = new Image();
        image.src = src;
        try {
          await image.decode();
        } catch {
          setError("This browser could not open that image.");
          return;
        }
        setError("");
        const current = useEditorStore.getState().logo;
        setLogo({
          src,
          aspect: image.naturalWidth / image.naturalHeight || 1,
          position: current?.position ?? "tr",
          size: current?.size ?? 64,
          opacity: current?.opacity ?? 1,
        });
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };
  return (
    <Disclosure title="Brand kit">
      <div className={styles.row}>
        <button onClick={pick}>{logo ? "Replace logo" : "Add logo"}</button>
        {logo && <button onClick={() => setLogo(null)}>Remove logo</button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {logo && (
        <>
          <label className={styles.row}>
            Logo corner
            <select
              aria-label="Logo corner"
              value={logo.position}
              onChange={(event) => setLogo({ ...logo, position: event.target.value as LogoPosition })}
            >
              {logoPositions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Logo size · {logo.size}px
            <input
              type="range"
              aria-label="Logo size"
              min={16}
              max={240}
              className="block w-full"
              value={logo.size}
              onChange={(event) => setLogo({ ...logo, size: event.currentTarget.valueAsNumber })}
            />
          </label>
          <label className="block">
            Logo opacity · {Math.round(logo.opacity * 100)}%
            <input
              type="range"
              aria-label="Logo opacity"
              min={0.1}
              max={1}
              step={0.05}
              className="block w-full"
              value={logo.opacity}
              onChange={(event) => setLogo({ ...logo, opacity: event.currentTarget.valueAsNumber })}
            />
          </label>
        </>
      )}
      <div className={styles.row}>
        <input type="color" aria-label="New brand color" value={draft} onChange={(event) => setDraft(event.target.value)} />
        <button onClick={() => writeBrandColors([draft, ...colors])}>Save brand color</button>
      </div>
      {colors.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {colors.map((color) => (
            <button
              key={color}
              aria-label={`Remove brand color ${color}`}
              title={`Remove ${color}`}
              className="h-5! w-5! min-w-0 rounded-full border border-white/20 p-0!"
              style={{ background: color }}
              onClick={() => writeBrandColors(colors.filter((other) => other !== color))}
            />
          ))}
        </div>
      )}
    </Disclosure>
  );
}

export default function LeftSidebar({ edit }: { edit: () => void }) {
  const image = useEditorStore((state) => state.image);
  const isScreenRecording = useEditorStore((state) => state.isScreenRecording);
  const browserFrame = useEditorStore((state) => state.browserFrame);
  const aspectRatio = useEditorStore((state) => state.aspectRatio);
  const deviceMockup = useEditorStore((state) => state.deviceMockup);
  const frameTitle = useEditorStore((state) => state.frameTitle);
  const deviceBezel = useEditorStore((state) => state.deviceBezel);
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
              value={allSizes.some((size) => size.ratio === aspectRatio) ? aspectRatio : ""}
              onChange={(event) => {
                if (event.target.value) setAspectRatio(event.target.value as typeof aspectRatio);
              }}
            >
              <option value="">Choose a size…</option>
              {sizeGroups.map(({ group, sizes }) => (
                <optgroup key={group} label={group}>
                  {sizes.map(({ name, ratio }) => (
                    <option key={name} value={ratio}>
                      {name} · {ratio.slice(7).replace("/", "×")}
                    </option>
                  ))}
                </optgroup>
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
        {deviceMockup !== "none" && (
          <div className={`${styles.pairs} mt-2`} role="group" aria-label="Bezel colour">
            {(["dark", "light"] as const).map((bezel) => (
              <button
                key={bezel}
                aria-pressed={deviceBezel === bezel}
                onClick={() => useEditorStore.getState().setDeviceBezel(bezel)}
              >
                {bezel === "dark" ? "Dark bezel" : "Light bezel"}
              </button>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
}
