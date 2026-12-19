import Scan from "./Scan";
import BrandSwatches from "./BrandSwatches";
import { detectors, type Finding } from "@/lib/redact";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Lock, Trash2, Unlock, X } from "lucide-react";
import { measureLabel, upright, type Layer } from "@/lib/markup";
import { useEditorStore } from "@/store/useEditorStore";
import type { useHistory } from "./useHistory";

import MarkupCanvas, { measureText, tools, type Tool } from "./MarkupCanvas";
import { arrange, bendable, toggleSelection, translate, linear } from "@/lib/selection";
export type { Tool } from "./MarkupCanvas";

export const toolShortcuts: Partial<Record<string, Tool>> = {
  v: "Select",
  b: "Blur",
  x: "Pixelate",
  s: "Spotlight",
  m: "Magnifier",
  e: "Emoji",
  n: "Callout",
};
const keyFor = (kind: Tool) => Object.keys(toolShortcuts).find((key) => toolShortcuts[key] === kind);
const emojis = ["✅", "❌", "⚠️", "🔥", "👉", "👆", "⭐", "❤️", "🎉", "💡", "🐛", "🔒", "🚀", "👀", "❓", "💯"];
const swatches = ["#ff405c", "#ff8a00", "#ffdb19", "#2ecc71", "#1e90ff", "#8b5cf6", "#111111", "#ffffff"];
const sizes = { S: 3, M: 6, L: 12 };
const fontSizes = { S: 3, M: 5, L: 8, XL: 12 };
const dashable = new Set<Layer["kind"]>(["Line", "Arrow", "Box", "Ellipse"]);

function Palette({ value, change }: { value: string; change: (color: string) => void }) {
  return (
    <>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Preset colors">
        {swatches.map((swatch) => (
          <button
            key={swatch}
            title={swatch}
            aria-label={"Color " + swatch}
            aria-pressed={value.toLowerCase() === swatch}
            onClick={() => change(swatch)}
            style={{ background: swatch, width: 22, height: 22, padding: 0, border: "1px solid #8888" }}
          />
        ))}
      </div>
      <BrandSwatches label="Annotation" onPick={change} />
    </>
  );
}
function Sizes({
  value,
  change,
  presets = sizes,
  label = "Preset sizes",
}: {
  value: number;
  change: (stroke: number) => void;
  presets?: Record<string, number>;
  label?: string;
}) {
  return (
    <div className="flex gap-1" role="group" aria-label={label}>
      {Object.entries(presets).map(([label, n]) => (
        <button key={label} aria-pressed={value === n} onClick={() => change(n)}>
          {label}
        </button>
      ))}
    </div>
  );
}
function Emojis({ value, change }: { value: string; change: (emoji: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Emoji">
      {emojis.map((emoji) => (
        <button key={emoji} aria-pressed={value === emoji} onClick={() => change(emoji)}>
          {emoji}
        </button>
      ))}
    </div>
  );
}

export default function MarkupEditor({
  src,
  initial,
  close,
  history,
}: {
  history: ReturnType<typeof useHistory>;
  src: string;
  initial: Tool;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  const [source, setSource] = useState<HTMLImageElement>();
  const [results, setResults] = useState<Finding[]>([]);
  const [error, setError] = useState("");
  const [tool, setTool] = useState<Tool>(initial);
  const [selection, setSelection] = useState<number[]>([]);
  const selected = selection.length === 1 ? selection[0] : -1;
  function select(i: number) {
    setSelection(i < 0 ? [] : [i]);
  }
  const [multi, setMulti] = useState(false);
  const [color, setColor] = useState("#ff405c");
  const [stroke, setStroke] = useState(6);
  const [text, setText] = useState("Label");
  const [emoji, setEmoji] = useState(emojis[0]);

  const { available, move } = history;
  const { layers, crop, adjustments } = useEditorStore((state) => state.markup);
  const layer = layers[selected];
  const blocked = selection.some((i) => layers[i]?.locked || layers[i]?.hidden);
  const grouped = selection.some((i) => layers[i]?.group);
  function changeGroup(group?: string) {
    commit(layers.map((l, i) => (selection.includes(i) ? { ...l, group } : l)));
  }
  function removeSelection() {
    commit(layers.filter((_, i) => !selection.includes(i)));
    select(-1);
    // The Delete button unmounts with the selection; keep focus in the dialog so ⌘/Ctrl Z still reaches it.
    dialog.current?.focus();
  }

  function commit(next: Layer[], area = crop) {
    useEditorStore.setState({ markup: { layers: next, crop: area, adjustments } });
  }
  function update(values: Partial<Layer>) {
    const next = { ...layer, ...values };
    if (
      (next.kind === "Text" || next.kind === "Callout") &&
      (values.text !== undefined || values.stroke !== undefined || values.bold !== undefined)
    )
      Object.assign(next, measureText(next.text, next.stroke, next.kind, next.bold));
    commit(layers.map((item, index) => (index === selected ? next : item)));
  }
  function reorder(to: number) {
    const next = layers.slice();
    next.splice(selected, 1);
    next.splice(to, 0, layer);
    commit(next);
    select(to);
  }

  useEffect(() => {
    dialog.current?.showModal();
    const original = new Image();
    original.src = src;
    original
      .decode()
      .then(() => setSource(original))
      .catch(() => setError("Cannot load this image."));
  }, [src]);

  return (
    <dialog
      className="markup"
      ref={dialog}
      tabIndex={-1}
      aria-label="Edit screenshot"
      onClose={close}
      onCancel={(event) => {
        if (results.length) event.preventDefault();
      }}
      onKeyDown={(event) => {
        const { target } = event;
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement
        )
          return;
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
          event.preventDefault();
          move(event.shiftKey);
          select(-1);
        }
        const shortcut = toolShortcuts[event.key.toLowerCase()];
        if (shortcut && !event.metaKey && !event.ctrlKey && !event.altKey) {
          setTool(shortcut);
          if (shortcut !== "Select") select(-1);
        }
        if (!selection.length || blocked) return;
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          removeSelection();
        }
        const distance = event.shiftKey ? 10 : 1;
        const delta = {
          x: event.key === "ArrowLeft" ? -distance : event.key === "ArrowRight" ? distance : 0,
          y: event.key === "ArrowUp" ? -distance : event.key === "ArrowDown" ? distance : 0,
        };
        if (source && (delta.x || delta.y)) {
          event.preventDefault();
          commit(
            translate(layers, selection, delta, crop ?? { x: 0, y: 0, w: source.width, h: source.height })
              .layers,
          );
        }
      }}
    >
      <div className="flex flex-wrap gap-1 items-center p-2 border-b border-panel-border">
        {tools.map((kind) => (
          <button
            key={kind}
            aria-pressed={tool === kind}
            title={keyFor(kind) ? `${kind} (${keyFor(kind)!.toUpperCase()})` : kind}
            onClick={() => {
              setTool(kind);
              select(-1);
              if (kind === "Highlight") setColor("#ffdb19");
            }}
          >
            {kind}
          </button>
        ))}
        <div className="flex gap-1 ml-auto">
          <button
            disabled={!available.undo}
            onClick={() => {
              move();
              select(-1);
            }}
          >
            Undo
          </button>
          <button
            disabled={!available.redo}
            onClick={() => {
              move(true);
              select(-1);
            }}
          >
            Redo
          </button>
          <button className="primary" disabled={!!results.length} onClick={() => dialog.current?.close()}>
            Done
          </button>
        </div>
      </div>
      <div className="markup-work">
        <div className="markup-board">
          {error ||
            (source ? (
              <MarkupCanvas
                source={source}
                layers={layers}
                crop={crop}
                tool={tool}
                style={{ color, stroke, text: tool === "Emoji" ? emoji : text }}
                results={results}
                selected={selection}
                select={setSelection}
                commit={commit}
              />
            ) : (
              "Opening image…"
            ))}
        </div>
        <aside aria-label="Layer properties">
          <p>
            {tool === "Select"
              ? "Drag to move. Shift-click to select several layers. Hold Alt to bypass snapping."
              : tool === "Text" || tool === "Step" || tool === "Emoji" || tool === "Callout"
                ? "Click to place."
                : "Drag to draw. Press V to select and move layers."}
            {tool === "Redact" && " Masks cover pixels with opaque black. Review every mask before sharing."}
            {(tool === "Blur" || tool === "Pixelate") &&
              " Exports keep only the obscured pixels. Use Redact for passwords and keys."}
          </p>
          {source && (
            <div hidden={tool !== "Redact" && !results.length}>
              <Scan
                source={source}
                results={results}
                change={setResults}
                apply={() => {
                  const masks: Layer[] = results
                    .filter((item) => item.checked)
                    .map(({ x, y, w, h, detector }, i) => ({
                      x,
                      y,
                      w,
                      h,
                      kind: "Redact",
                      name: (detectors.find((d) => d.id === detector)?.label ?? "Scan") + " mask " + (i + 1),
                      text: "",
                      stroke: 1,
                      color: "#000000",
                      hidden: false,
                      locked: false,
                    }));
                  commit([...layers, ...masks]);
                  select(layers.length);
                  setResults([]);
                }}
              />
            </div>
          )}
          {crop && (
            <button onClick={() => commit(layers, null)}>
              Reset crop · {crop.w} × {crop.h}
            </button>
          )}
          {!selection.length && tool !== "Select" && tool !== "Crop" && tool !== "Redact" && (
            <>
              {tool === "Callout" && (
                <input aria-label="New text" value={text} onChange={(e) => setText(e.target.value)} />
              )}
              {tool === "Text" && (
                <textarea aria-label="New text" rows={2} value={text} onChange={(e) => setText(e.target.value)} />
              )}
              {tool === "Emoji" && <Emojis value={emoji} change={setEmoji} />}
              <label>
                Color
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
              </label>
              <Palette value={color} change={setColor} />
              {tool !== "Highlight" && (
                <>
                  <label>
                    Size
                    <input
                      type="range"
                      min="1"
                      max="60"
                      value={stroke}
                      onChange={(e) => setStroke(+e.target.value)}
                    />
                  </label>
                  <Sizes value={stroke} change={setStroke} />
                </>
              )}
            </>
          )}
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Layers · {layers.length}</h2>
            {layers.length > 1 && (
              <button
                aria-pressed={multi}
                onClick={() => {
                  setMulti(!multi);
                  setTool("Select");
                }}
              >
                Multi-select
              </button>
            )}
          </div>
          {!layers.length && <p>New shapes appear here.</p>}
          <div className="flex flex-col-reverse gap-1">
            {layers.map((item, i) => (
              <button
                key={i}
                aria-pressed={selection.includes(i)}
                className="truncate text-left"
                onClick={(event) => {
                  setTool("Select");
                  setSelection(toggleSelection(layers, selection, i, event.shiftKey || multi));
                }}
              >
                {item.group ? "Grouped · " : ""}
                {item.hidden ? "Hidden · " : ""}
                {item.locked ? "Locked · " : ""}
                {item.name}
              </button>
            ))}
          </div>
          {selection.length > 1 && (
            <section className="grid gap-2">
              <p>
                {selection.length} selected{blocked ? " · Locked or hidden layers cannot move." : ""}
              </p>
              <div className="flex gap-1">
                {grouped ? (
                  <button onClick={() => changeGroup()}>Ungroup</button>
                ) : (
                  <button disabled={blocked} onClick={() => changeGroup(crypto.randomUUID())}>
                    Group
                  </button>
                )}
                <button onClick={() => select(-1)}>Deselect</button>
                <button disabled={blocked} onClick={removeSelection}>
                  Delete
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(["x", "y"] as const).map((axis) =>
                  (["start", "center", "end"] as const).map((mode, i) => (
                    <button
                      disabled={blocked || grouped}
                      key={axis + mode}
                      onClick={() => commit(arrange(layers, selection, axis, mode))}
                    >
                      {(axis === "x" ? ["Left", "Center", "Right"] : ["Top", "Middle", "Bottom"])[i]}
                    </button>
                  )),
                )}
              </div>
              {selection.length >= 3 && (
                <div className="flex">
                  {(["x", "y"] as const).map((axis) => (
                    <button
                      key={axis}
                      disabled={blocked || grouped}
                      onClick={() => commit(arrange(layers, selection, axis, "space"))}
                    >
                      Space {axis === "x" ? "horizontally" : "vertically"}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
          {layer && (
            <>
              <div className="layer-actions">
                <button title="Deselect" onClick={() => select(-1)}>
                  <X />
                </button>
                <button
                  title={layer.locked ? "Unlock" : "Lock"}
                  onClick={() => update({ locked: !layer.locked })}
                >
                  {layer.locked ? <Lock /> : <Unlock />}
                </button>
                {layer.kind !== "Redact" && (
                  <button
                    title={layer.hidden ? "Show layer" : "Hide layer"}
                    disabled={layer.locked}
                    onClick={() => update({ hidden: !layer.hidden })}
                  >
                    {layer.hidden ? <EyeOff /> : <Eye />}
                  </button>
                )}
                <button
                  title="Raise layer"
                  disabled={layer.locked || selected === layers.length - 1}
                  onClick={() => reorder(selected + 1)}
                >
                  <ArrowUp />
                </button>
                <button
                  title="Lower layer"
                  disabled={layer.locked || selected === 0}
                  onClick={() => reorder(selected - 1)}
                >
                  <ArrowDown />
                </button>
                <button
                  title="Duplicate layer"
                  onClick={() => {
                    commit([
                      ...layers,
                      { ...layer, locked: false, name: layer.name + " copy", x: layer.x + 8, y: layer.y + 8 },
                    ]);
                    select(layers.length);
                  }}
                >
                  <Copy />
                </button>
                <button
                  title="Delete layer"
                  disabled={layer.locked}
                  onClick={removeSelection}
                >
                  <Trash2 />
                </button>
              </div>
              <fieldset disabled={layer.locked} className="grid gap-2">
                <input
                  aria-label="Layer name"
                  value={layer.name}
                  onChange={(e) => update({ name: e.target.value })}
                  onBlur={() => {
                    if (!layer.name.trim()) update({ name: layer.kind });
                  }}
                />
                {layer.kind === "Emoji" && <Emojis value={layer.text} change={(text) => update({ text })} />}
                {layer.kind === "Callout" && (
                  <input
                    aria-label="Layer text"
                    value={layer.text}
                    onChange={(e) => update({ text: e.target.value })}
                  />
                )}
                {layer.kind === "Text" && (
                  <>
                    <textarea
                      aria-label="Layer text"
                      rows={Math.min(6, layer.text.split("\n").length + 1)}
                      value={layer.text}
                      onChange={(e) => update({ text: e.target.value })}
                    />
                    <Sizes
                      label="Font size"
                      presets={fontSizes}
                      value={layer.stroke}
                      change={(stroke) => update({ stroke })}
                    />
                    <label>
                      <input
                        type="checkbox"
                        checked={layer.bold !== false}
                        onChange={() => update({ bold: layer.bold === false })}
                      />
                      Bold
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!layer.outline}
                        onChange={() => update({ outline: !layer.outline || undefined })}
                      />
                      Outline
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!layer.fill}
                        onChange={() => update({ fill: layer.fill ? undefined : "#ffffff" })}
                      />
                      Background
                    </label>
                    {layer.fill && (
                      <label>
                        Background color
                        <input type="color" value={layer.fill} onChange={(e) => update({ fill: e.target.value })} />
                      </label>
                    )}
                    <label>
                      Align
                      <select
                        value={layer.align ?? "left"}
                        onChange={(e) => update({ align: e.target.value === "center" ? "center" : undefined })}
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                      </select>
                    </label>
                  </>
                )}
                {layer.kind === "Measure" && <output aria-label="Measurement">{measureLabel(layer)}</output>}
                {bendable(layer) && (
                  <label>
                    <input
                      type="checkbox"
                      checked={!!layer.bend}
                      onChange={() =>
                        update({
                          // A new curve bows perpendicular to the chord by a quarter of its length.
                          bend: layer.bend
                            ? undefined
                            : { x: Math.round(-layer.h / 2), y: Math.round(layer.w / 2) },
                        })
                      }
                    />
                    Curved
                  </label>
                )}
                {layer.kind === "Arrow" && (
                  <label>
                    <input
                      type="checkbox"
                      checked={layer.heads === "both"}
                      onChange={() => update({ heads: layer.heads === "both" ? undefined : "both" })}
                    />
                    Double-headed
                  </label>
                )}
                {dashable.has(layer.kind) && (
                  <label>
                    <input
                      type="checkbox"
                      checked={!!layer.dashed}
                      onChange={() => update({ dashed: !layer.dashed || undefined })}
                    />
                    Dashed
                  </label>
                )}
                {!upright(layer.kind) && (
                  <label>
                    Opacity
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={Math.round((layer.opacity ?? 1) * 100)}
                      onChange={(e) => update({ opacity: +e.target.value >= 100 ? undefined : +e.target.value / 100 })}
                    />
                  </label>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {(["x", "y", "w", "h"] as const).map((key) =>
                    (layer.kind === "Text" || layer.kind === "Callout" || layer.kind === "Step") &&
                    (key === "w" || key === "h") ? null : (
                      <label key={key}>
                        {key.toUpperCase()}
                        <input
                          type="number"
                          value={layer[key]}
                          onChange={(e) => {
                            const n = e.target.valueAsNumber;
                            if (
                              Number.isFinite(n) &&
                              Math.abs(n) <= 65535 &&
                              (key === "x" || key === "y" || Math.round(n) !== 0 || linear(layer))
                            )
                              update({ [key]: Math.round(n) });
                          }}
                        />
                      </label>
                    ),
                  )}
                </div>
                {!linear(layer) && !upright(layer.kind) && (
                  <label>
                    Rotation
                    <input
                      aria-label="Rotation"
                      type="number"
                      value={layer.angle ?? 0}
                      onChange={(e) => {
                        if (Number.isFinite(e.target.valueAsNumber))
                          update({ angle: e.target.valueAsNumber % 360 });
                      }}
                    />
                  </label>
                )}
                {layer.kind !== "Redact" && (
                  <>
                    <label>
                      Color
                      <input
                        type="color"
                        value={layer.color}
                        onChange={(e) => update({ color: e.target.value })}
                      />
                    </label>
                    <Palette value={layer.color} change={(color) => update({ color })} />
                    {layer.kind !== "Highlight" && layer.kind !== "Step" && layer.kind !== "Emoji" && (
                      <label>
                        Size
                        <input
                          type="range"
                          min="1"
                          max="60"
                          value={layer.stroke}
                          onChange={(e) => update({ stroke: +e.target.value })}
                        />
                      </label>
                    )}
                  </>
                )}
              </fieldset>
            </>
          )}
        </aside>
      </div>
    </dialog>
  );
}
