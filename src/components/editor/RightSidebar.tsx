"use client";

import { useState } from "react";
import { Check, LayoutTemplate, Palette } from "lucide-react";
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
      {presets ? <Presets /> : <Backgrounds />}
    </aside>
  );
}
