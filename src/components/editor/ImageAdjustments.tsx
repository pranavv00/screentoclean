import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw } from "lucide-react";
import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import { neutral, outputSize, type Adjustments } from "@/lib/imageAdjustments";
import styles from "./Inspector.module.css";

const fields = [
  ["brightness", "Brightness"],
  ["contrast", "Contrast"],
  ["saturation", "Saturation"],
  ["opacity", "Opacity"],
] as const;

export function ImageAdjustments() {
  const markup = useEditorStore((s) => s.markup);
  const value = markup.adjustments ?? neutral;
  function update(changes: Partial<Adjustments>) {
    const adjustments = { ...value, ...changes };
    useEditorStore.setState({ markup: { ...markup, adjustments } });
  }
  function turn(by: number) {
    update({ turns: (value.turns + by + 4) % 4, flipX: value.flipY, flipY: value.flipX });
  }
  return (
    <details className={styles.transforms}>
      <summary>Image adjustments</summary>
      <div className={styles.pairs}>
        <button onClick={() => turn(-1)} title="Rotate left">
          <RotateCcw />
          90° left
        </button>
        <button onClick={() => turn(1)} title="Rotate right">
          <RotateCw />
          90° right
        </button>
        <button aria-pressed={value.flipX} onClick={() => update({ flipX: !value.flipX })}>
          <FlipHorizontal2 />
          Flip X
        </button>
        <button aria-pressed={value.flipY} onClick={() => update({ flipY: !value.flipY })}>
          <FlipVertical2 />
          Flip Y
        </button>
      </div>
      {fields.map(([key, label]) => (
        <label key={key}>
          <span className={styles.row}>
            {label}
            <output>{value[key]}%</output>
          </span>
          <input
            type="range"
            aria-label={label}
            min={0}
            max={key === "opacity" ? 100 : 200}
            value={value[key]}
            onChange={(e) => update({ [key]: +e.target.value })}
          />
        </label>
      ))}
      <button
        className="w-full"
        disabled={!markup.adjustments}
        onClick={() => useEditorStore.setState({ markup: { ...markup, adjustments: undefined } })}
      >
        Reset image
      </button>
      <p>
        Crop and annotate on the original. Colors and opacity affect only the image. Rotation and flips
        include annotations.
      </p>
    </details>
  );
}

export function CanvasSize() {
  const ratio = useEditorStore((s) => s.aspectRatio);
  const size = outputSize(ratio);
  const [error, setError] = useState("");
  return (
    <details className={styles.transforms}>
      <summary>{size ? `Canvas · ${size.width} × ${size.height}` : "Custom canvas"}</summary>
      <form
        key={ratio}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const width = Number(data.get("width")),
            height = Number(data.get("height"));
          if (width * height > 67108864 || Math.max(width / height, height / width) > 8) {
            setError("Use at most 64 megapixels and an aspect ratio between 1:8 and 8:1.");
            return;
          }
          setError("");
          useEditorStore.getState().setAspectRatio(`custom:${width}/${height}`);
        }}
      >
        <div className={styles.pairs}>
          <label>
            Width
            <input
              name="width"
              type="number"
              aria-label="Canvas width"
              required
              min={1}
              max={16384}
              defaultValue={size?.width ?? 1200}
            />
          </label>
          <label>
            Height
            <input
              name="height"
              type="number"
              aria-label="Canvas height"
              required
              min={1}
              max={16384}
              defaultValue={size?.height ?? 630}
            />
          </label>
        </div>
        <p>Output pixels. The frame fills the canvas and may crop the image.</p>
        {error && <span role="alert">{error}</span>}
        <button className="w-full" type="submit">
          Apply dimensions
        </button>
      </form>
    </details>
  );
}
