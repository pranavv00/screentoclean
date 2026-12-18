"use client";

import { useState } from "react";
import { Check, LayoutTemplate, Palette, Shuffle } from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import { backgroundCategories, backgroundPresets } from "@/data/backgrounds";
import { masterPresets } from "@/data/presets";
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

function GradientBuilder() {
  const [from, setFrom] = useState("#6a11cb");
  const [to, setTo] = useState("#2575fc");
  const [angle, setAngle] = useState(135);
  const apply = (next: { from?: string; to?: string; angle?: number }) => {
    const value = { from, to, angle, ...next };
    setFrom(value.from);
    setTo(value.to);
    setAngle(value.angle);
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

function Backgrounds() {
  const type = useEditorStore((state) => state.backgroundType);
  const color = useEditorStore((state) => state.backgroundValue);
  const [category, setCategory] = useState("all");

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
      </div>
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
        <button className="w-full" title="Random background, padding, shadow and roundness" onClick={shuffleStyle}>
          <Shuffle size={14} /> Shuffle style
        </button>
      </section>
      {presets ? <Presets /> : <Backgrounds />}
    </aside>
  );
}
