"use client";

import { useEffect, useState } from "react";
import { imageColors, suggestedBackgrounds } from "@/lib/palette";
import { Check, LayoutTemplate, Palette, Shuffle, Trash2 } from "lucide-react";
import { presetStyle, readMyPresets, writeMyPresets, type MyPreset } from "@/lib/myPresets";
import { FLAT_TILT, useEditorStore } from "@/store/useEditorStore";
import { backgroundCategories, backgroundPresets } from "@/data/backgrounds";
import { masterPresets } from "@/data/presets";
import BrandSwatches from "./BrandSwatches";
import styles from "./Inspector.module.css";

const gradients = backgroundPresets.filter((bg) => !bg.value.startsWith("#"));
const categories = backgroundCategories.filter(
  (cat) => cat.id === "all" || gradients.some((bg) => bg.category === cat.id),
);
const colors = [
  ...new Set([
    "#000000",
    "#1a1a2e",
    "#2d3436",
    "#636e72",
    "#b2bec3",
    "#dfe6e9",
    "#ffffff",
    "#ff6b6b",
    "#feca57",
    "#48dbfb",
    "#ff9ff3",
    "#54a0ff",
    ...backgroundPresets.filter((bg) => bg.value.startsWith("#")).map((bg) => bg.value),
  ]),
];

function Swatch({ name, value }: { name: string; value: string }) {
  const selected = useEditorStore((state) => state.backgroundValue === value);

  return (
    <button
      className={styles.swatch}
      aria-label={name}
      title={name}
      aria-pressed={selected}
      style={{ background: value }}
      onClick={() => useEditorStore.getState().setBackgroundValue(value)}
    >
      {selected && <Check size={16} strokeWidth={3} />}
    </button>
  );
}

const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

export function shuffleStyle() {
  useEditorStore.setState({
    backgroundType: "gradient",
    backgroundValue: pick(gradients).value,
    padding: pick([48, 64, 80, 96]),
    shadow: pick([20, 40, 60, 80]),
    rounded: pick([8, 12, 16, 24]),
    activePresetId: null,
  });
}

/** Reads the builder's controls back out of the current background, falling back to the builder defaults. */
function parseGradient(background: string) {
  const colors = background.startsWith("linear-gradient") ? background.match(/#[0-9a-f]{6}\b/gi) : null;
  const angle = background.startsWith("linear-gradient") ? /\((-?\d+(?:\.\d+)?)deg/.exec(background) : null;
  return {
    from: colors?.[0] ?? "#6a11cb",
    to: colors?.at(-1) ?? "#2575fc",
    angle: angle ? Number(angle[1]) : 135,
  };
}

function GradientBuilder() {
  const { from, to, angle } = parseGradient(useEditorStore((state) => state.backgroundValue));
  const apply = (next: { from?: string; to?: string; angle?: number }) => {
    const value = { from, to, angle, ...next };
    useEditorStore
      .getState()
      .setBackgroundValue(`linear-gradient(${value.angle}deg, ${value.from} 0%, ${value.to} 100%)`);
  };
  return (
    <details className={styles.transforms}>
      <summary>Custom gradient</summary>
      <div className={styles.row}>
        <input
          type="color"
          aria-label="Gradient start color"
          value={from}
          onChange={(event) => apply({ from: event.target.value })}
        />
        <span
          className="h-6 flex-1 rounded-md"
          style={{ background: `linear-gradient(${angle}deg, ${from}, ${to})` }}
        />
        <input
          type="color"
          aria-label="Gradient end color"
          value={to}
          onChange={(event) => apply({ to: event.target.value })}
        />
      </div>
      <BrandSwatches label="Gradient start" onPick={(color) => apply({ from: color })} />
      <BrandSwatches label="Gradient end" onPick={(color) => apply({ to: color })} />
      <label className="block">
        Angle · {angle}°
        <input
          type="range"
          aria-label="Gradient angle"
          min={0}
          max={360}
          value={angle}
          className="block w-full"
          onChange={(event) => apply({ angle: event.currentTarget.valueAsNumber })}
        />
      </label>
    </details>
  );
}

function ImageBackground() {
  const blur = useEditorStore((state) => state.backgroundBlur);
  return (
    <label className="block">
      Blur · {blur}px
      <input
        type="range"
        aria-label="Background blur"
        min={0}
        max={40}
        className="block w-full"
        value={blur}
        onChange={(event) => useEditorStore.getState().setBackgroundBlur(event.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

function ScreenshotBackgrounds() {
  const image = useEditorStore((state) => state.image);
  const isVideo = useEditorStore((state) => state.isVideo);
  const background = useEditorStore((state) => state.backgroundValue);
  const [sampled, setSampled] = useState<{ image: string; colors: string[] | null } | null>(null);
  useEffect(() => {
    if (!image || isVideo) return;
    const element = new Image();
    element.crossOrigin = "anonymous";
    element.onload = () => setSampled({ image, colors: imageColors(element) });
    element.onerror = () => setSampled({ image, colors: null });
    element.src = image;
    return () => {
      element.onload = element.onerror = null;
    };
  }, [image, isVideo]);
  const colors = !isVideo && sampled?.image === image ? sampled.colors : null;
  if (!colors) return null;
  return (
    <div role="group" aria-label="From your screenshot">
      <p>From your screenshot</p>
      <div className={styles.colors}>
        {suggestedBackgrounds(colors).map((suggestion, index) => (
          <button
            key={suggestion.value}
            className={styles.swatch}
            aria-label={`Screenshot ${suggestion.type} ${index + 1}`}
            title={suggestion.value}
            aria-pressed={background === suggestion.value}
            style={{ background: suggestion.value }}
            onClick={() =>
              useEditorStore.setState({
                backgroundType: suggestion.type,
                backgroundValue: suggestion.value,
                activePresetId: null,
              })
            }
          >
            {background === suggestion.value && <Check size={16} strokeWidth={3} />}
          </button>
        ))}
      </div>
    </div>
  );
}

function Backgrounds() {
  const type = useEditorStore((state) => state.backgroundType);
  const color = useEditorStore((state) => state.backgroundValue);
  const [category, setCategory] = useState("all");
  const [error, setError] = useState("");
  // Created on demand so the editor keeps a single file input for media import.
  const chooseImage = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp,image/avif";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > 8_000_000) return setError("Choose an image under 8 MB.");
      const reader = new FileReader();
      reader.onload = () => {
        setError("");
        useEditorStore.setState({
          backgroundType: "image",
          backgroundValue: String(reader.result),
          activePresetId: null,
        });
      };
      reader.onerror = () => setError("This image could not be read.");
      reader.readAsDataURL(file);
    };
    input.click();
  };

  return (
    <section>
      <div className={styles.types} role="group" aria-label="Background type">
        {(["gradient", "solid", "transparent"] as const).map((option) => (
          <button
            key={option}
            aria-pressed={option === type}
            onClick={() => useEditorStore.getState().setBackgroundType(option)}
          >
            {option}
          </button>
        ))}
        <button aria-pressed={type === "image"} onClick={chooseImage}>
          image
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <ScreenshotBackgrounds />
      {type === "image" && <ImageBackground />}
      {type === "gradient" && (
        <>
          <label className={styles.row}>
            Collection
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </label>
          <GradientBuilder />
          <div className={styles.grid}>
            {gradients
              .filter((bg) => category === "all" || bg.category === category)
              .map((bg) => (
                <Swatch key={bg.id} name={bg.name} value={bg.value} />
              ))}
          </div>
        </>
      )}
      {type === "solid" && (
        <>
          <label className={styles.row}>
            <input
              type="color"
              aria-label="Background color"
              value={color}
              onChange={(event) => useEditorStore.getState().setBackgroundValue(event.target.value)}
            />
            <span className="uppercase font-mono">{color}</span>
          </label>
          <BrandSwatches label="Background" onPick={(value) => useEditorStore.getState().setBackgroundValue(value)} />
          <div className={styles.colors}>
            {colors.map((value) => (
              <Swatch key={value} name={value} value={value} />
            ))}
          </div>
        </>
      )}
      {type === "transparent" && <p>Export as PNG to keep the background transparent.</p>}
    </section>
  );
}

function MyPresets() {
  // Mounted only after the user opens the Presets tab, so reading localStorage here never runs on the server.
  const [presets, setPresets] = useState<MyPreset[]>(readMyPresets);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const save = (next: MyPreset[]) => {
    try {
      writeMyPresets(next);
      setPresets(next);
      setError("");
    } catch {
      setError("Browser storage is full. Delete a preset or use a smaller background image.");
    }
  };

  return (
    <section className={styles.presets}>
      <h2>My presets</h2>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const label = name.trim() || `Preset ${presets.length + 1}`;
          save([
            ...presets,
            {
              id: crypto.randomUUID(),
              name: label,
              style: presetStyle(useEditorStore.getState()),
            },
          ]);
          setName("");
        }}
      >
        <input
          type="text"
          aria-label="Preset name"
          placeholder="Name this style"
          maxLength={40}
          className="min-w-0 flex-1"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className="px-2">
          Save style
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {presets.map((preset) => (
        <div key={preset.id} className="flex gap-2">
          <button
            className="flex-1"
            onClick={() => {
              const video = useEditorStore.getState().isVideo;
              useEditorStore.setState({
                deviceMockup: "none",
                tilt: FLAT_TILT,
                ...preset.style,
                ...(video ? { aspectRatio: "auto" as const } : {}),
                activePresetId: null,
              });
            }}
          >
            <span
              className={styles.thumbnail}
              style={{
                background: preset.style.backgroundValue.startsWith("data:")
                  ? "#444"
                  : preset.style.backgroundValue,
              }}
            />
            <span>{preset.name}</span>
          </button>
          <button
            aria-label={`Delete ${preset.name}`}
            title="Delete preset"
            className="px-2"
            onClick={() => save(presets.filter((item) => item.id !== preset.id))}
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </section>
  );
}

function Presets() {
  const current = useEditorStore((state) => state.activePresetId);
  const video = useEditorStore((state) => state.isVideo);

  return (
    <section className={styles.presets}>
      <p>
        {video
          ? "Apply the style and keep the video ratio."
          : "Apply a background, layout and frame together."}
      </p>
      {masterPresets.map(({ id, name, settings }) => (
        <button
          key={id}
          aria-pressed={current === id}
          onClick={() => {
            useEditorStore.getState().applyPreset({
              ...settings,
              aspectRatio: video ? "auto" : settings.aspectRatio,
              activePresetId: id,
            });
          }}
        >
          <span className={styles.thumbnail} style={{ background: settings.backgroundValue }} />
          <span>
            {name}
            <small>
              {video || settings.aspectRatio === "auto" ? "Auto" : settings.aspectRatio.replace("/", ":")}
              {" · "}
              {settings.padding}px padding
            </small>
          </span>
          {current === id && <Check className="ml-auto" />}
        </button>
      ))}
    </section>
  );
}

export default function RightSidebar() {
  const [presets, setPresets] = useState(false);

  return (
    <aside aria-label="Backgrounds and presets" className={`${styles.panel} ${styles.right}`}>
      <section className={styles.tabs}>
        <button aria-pressed={!presets} onClick={() => setPresets(false)}>
          <Palette /> Backgrounds
        </button>
        <button aria-pressed={presets} onClick={() => setPresets(true)}>
          <LayoutTemplate /> Presets
        </button>
      </section>
      <section>
        <button
          className="w-full"
          title="Random background, padding, shadow and roundness"
          onClick={shuffleStyle}
        >
          <Shuffle size={14} /> Shuffle style
        </button>
      </section>
      {presets ? (
        <>
          <MyPresets />
          <Presets />
        </>
      ) : (
        <Backgrounds />
      )}
    </aside>
  );
}
