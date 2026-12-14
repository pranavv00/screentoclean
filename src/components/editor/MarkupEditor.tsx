import Scan from "./Scan";
import type { Finding } from "@/lib/redact";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Lock, Trash2, Unlock, X } from "lucide-react";
import { bounds, drawLayer, type Box, type Layer } from "@/lib/markup";
import { useEditorStore } from "@/store/useEditorStore";
import type { useHistory } from "./useHistory";

const tools = ["Redact", "Arrow", "Box", "Ellipse", "Highlight", "Text", "Crop"] as const;
export type Tool = (typeof tools)[number];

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
  const canvas = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<HTMLImageElement>();
  const [results, setResults] = useState<Finding[]>([]);
  const [error, setError] = useState("");
  const [tool, setTool] = useState<Tool>(initial);
  const [selected, select] = useState(-1);
  const [color, setColor] = useState("#ff405c");
  const [stroke, setStroke] = useState(6);
  const [text, setText] = useState("Label");
  const [drag, setDrag] = useState<Box>();
  const { available, move } = history;
  const { layers, crop } = useEditorStore((state) => state.markup);
  const layer = layers[selected];

  function commit(next: Layer[], area = crop) {
    useEditorStore.setState({ markup: { layers: next, crop: area } });
  }
  function update(values: Partial<Layer>) {
    commit(layers.map((item, index) => (index === selected ? { ...item, ...values } : item)));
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

  function create(box: Box): Layer {
    if (tool === "Crop") throw new Error("Crop is a canvas property");
    return {
      ...box,
      kind: tool,
      color,
      stroke,
      text,
      hidden: false,
      locked: false,
      name: tool + " " + (layers.length + 1),
    };
  }

  useEffect(() => {
    if (!source || !canvas.current) return;
    const ctx = canvas.current.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, source.width, source.height);
    ctx.drawImage(source, 0, 0);
    for (const item of layers) drawLayer(ctx, item);
    if (drag && tool !== "Crop") {
      drawLayer(ctx, { ...drag, kind: tool, color, stroke, text, hidden: false, locked: false, name: "" });
    }
    for (const [index, item] of results.entries()) {
      ctx.save();
      ctx.fillStyle = item.checked ? "#ffa60066" : "#99999933";
      ctx.fillRect(item.x, item.y, item.w, item.h);
      ctx.strokeStyle = item.checked ? "#ff8000" : "#999";
      ctx.lineWidth = 2;
      ctx.strokeRect(item.x, item.y, item.w, item.h);
      ctx.fillStyle = "#000";
      ctx.fillRect(item.x, item.y, 22, 22);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(String(index + 1), item.x + 3, item.y + 17);
      ctx.restore();
    }
    const area = drag && tool === "Crop" ? bounds(drag) : crop;
    if (area) {
      ctx.fillStyle = "rgba(10,10,20,.65)";
      ctx.beginPath();
      ctx.rect(0, 0, source.width, source.height);
      ctx.rect(area.x, area.y, area.w, area.h);
      ctx.fill("evenodd");
    }
    if (!drag && layer && !layer.hidden) {
      ctx.save();
      ctx.strokeStyle = "#73baff";
      ctx.lineWidth = Math.max(1, source.width / 600);
      ctx.setLineDash([ctx.lineWidth * 3, ctx.lineWidth * 2]);
      ctx.strokeRect(layer.x, layer.y, layer.w, layer.h);
      ctx.restore();
    }
  }, [source, layers, drag, crop, layer, tool, color, stroke, text, results]);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = Math.round((el.width * (event.clientX - rect.left)) / rect.width);
    const y = Math.round((el.height * (event.clientY - rect.top)) / rect.height);
    return { x: Math.max(0, Math.min(el.width, x)), y: Math.max(0, Math.min(el.height, y)) };
  }
  function region(event: React.PointerEvent<HTMLCanvasElement>, start: Box) {
    const end = point(event);
    return { ...start, w: end.x - start.x, h: end.y - start.y };
  }

  return (
    <dialog
      className="markup"
      ref={dialog}
      aria-label="Edit screenshot"
      onClose={close}
      onCancel={(event) => {
        if (results.length) event.preventDefault();
      }}
      onKeyDown={(event) => {
        if (event.target instanceof HTMLInputElement) return;
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
          event.preventDefault();
          move(event.shiftKey);
          select(-1);
        }
        if (layer && !layer.locked && event.key === "Delete") {
          commit(layers.filter((item) => item !== layer));
          select(-1);
        }
      }}
    >
      <div className="flex flex-wrap gap-1 items-center p-2 border-b border-panel-border">
        {tools.map((kind) => (
          <button
            key={kind}
            aria-pressed={tool === kind}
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
              <canvas
                ref={canvas}
                width={source.width}
                height={source.height}
                aria-label="Draw on screenshot"
                onPointerDown={(event) => {
                  if (event.button !== 0 || !event.isPrimary) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  select(-1);
                  setDrag({ ...point(event), w: 0, h: 0 });
                }}
                onPointerMove={(event) => {
                  if (drag && event.isPrimary) setDrag(region(event, drag));
                }}
                onPointerCancel={() => setDrag(undefined)}
                onPointerUp={(event) => {
                  if (!drag || !event.isPrimary) return;
                  const box = region(event, drag);
                  setDrag(undefined);
                  if (tool === "Text") {
                    if (!text.trim()) return;
                    box.w = stroke * 3 * text.length;
                    box.h = stroke * 5;
                  } else if (tool === "Arrow" ? Math.hypot(box.w, box.h) < 2 : !box.w || !box.h) return;
                  if (tool === "Crop") commit(layers, bounds(box));
                  else {
                    commit([...layers, create(box)]);
                    select(layers.length);
                  }
                }}
              />
            ) : (
              "Opening image…"
            ))}
        </div>
        <aside aria-label="Layer properties">
          <p>
            {tool === "Text" ? "Click to place text." : "Drag over the original screenshot to draw."} Redact
            covers pixels with opaque black. Review every mask before sharing.
          </p>
          {source && (
            <Scan
              source={source}
              results={results}
              change={setResults}
              apply={() => {
                const masks: Layer[] = results
                  .filter((item) => item.checked)
                  .map(({ x, y, w, h, kind }, i) => ({
                    x,
                    y,
                    w,
                    h,
                    kind: "Redact",
                    name: kind + " mask " + (i + 1),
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
          )}
          {crop && (
            <button onClick={() => commit(layers, null)}>
              Reset crop · {crop.w} × {crop.h}
            </button>
          )}
          {!layer && tool !== "Crop" && tool !== "Redact" && (
            <>
              {tool === "Text" && (
                <input aria-label="New text" value={text} onChange={(e) => setText(e.target.value)} />
              )}
              <label>
                Color
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
              </label>
              {tool !== "Highlight" && (
                <label>
                  Size
                  <input
                    type="range"
                    min="1"
                    max="30"
                    value={stroke}
                    onChange={(e) => setStroke(+e.target.value)}
                  />
                </label>
              )}
            </>
          )}
          <h2 className="font-semibold">Layers · {layers.length}</h2>
          {!layers.length && <p>New shapes appear here.</p>}
          <div className="flex flex-col-reverse gap-1">
            {layers.map((item, i) => (
              <button
                key={i}
                aria-pressed={i === selected}
                className="truncate text-left"
                onClick={() => select(i)}
              >
                {item.hidden ? "Hidden · " : ""}
                {item.locked ? "Locked · " : ""}
                {item.name}
              </button>
            ))}
          </div>
          {layer && (
            <>
              <div className="flex flex-wrap gap-1">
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
                  onClick={() => {
                    commit(layers.filter((item) => item !== layer));
                    select(-1);
                  }}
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
                {layer.kind === "Text" && (
                  <input
                    aria-label="Layer text"
                    value={layer.text}
                    onChange={(e) => update({ text: e.target.value })}
                  />
                )}
                <div className="grid grid-cols-2 gap-2">
                  {(["x", "y", "w", "h"] as const).map((key) =>
                    layer.kind === "Text" && (key === "w" || key === "h") ? null : (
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
                              (key === "x" || key === "y" || n !== 0 || layer.kind === "Arrow")
                            )
                              update({ [key]: Math.round(n) });
                          }}
                        />
                      </label>
                    ),
                  )}
                </div>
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
                    {layer.kind !== "Highlight" && (
                      <label>
                        Size
                        <input
                          type="range"
                          min="1"
                          max="30"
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
