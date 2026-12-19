import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Trash2, X } from "lucide-react";
import {
  MAX_IMAGES,
  detectOverlaps,
  layouts,
  renderCombined,
  type CombineAlign,
  type CombineFit,
  type CombineImage,
  type CombineLayout,
  type CombineOptions,
} from "@/lib/combine";
import { useEditorStore } from "@/store/useEditorStore";

let last: Omit<CombineOptions, "images" | "overlaps"> & { trim: boolean } = {
  layout: "row",
  gap: 24,
  background: "#ffffff",
  align: "center",
  fit: "match-height",
  labels: true,
  captions: ["Before", "After"],
  divider: false,
  corner: 0,
  trim: true,
};

const fits: Record<CombineFit, string> = { "match-height": "Match heights", "match-width": "Match widths", original: "Original sizes" };
const aligns: Record<CombineAlign, string> = { start: "Start", center: "Center", end: "End" };

function read(file: File) {
  return new Promise<CombineImage>((resolve, reject) => {
    const src = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ src, name: file.name || "Pasted image", width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error(file.name));
    };
    image.src = src;
  });
}

export default function Combine({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<Element | null>(null);
  const [settings, setSettings] = useState(last);
  const [images, setImages] = useState<CombineImage[]>([]);
  const [detected, setDetected] = useState<{ images: CombineImage[]; overlaps: number[] }>();
  const [preview, setPreview] = useState<{ url: string; width: number; height: number; notice: string }>();
  const [message, setMessage] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const set = (patch: Partial<typeof settings>) => setSettings((value) => (last = { ...value, ...patch }));
  const stitch = settings.layout === "stitch";
  // Overlaps found for an earlier list must not trim a reordered one.
  const overlaps = detected?.images === images ? detected.overlaps : [];
  const options: CombineOptions = { ...settings, images, overlaps: stitch && settings.trim ? overlaps : [] };

  useEffect(() => {
    trigger.current = document.activeElement;
    // Wait a frame so the key press that opened us (Enter in the palette) cannot activate a control in here.
    const frame = requestAnimationFrame(() => {
      dialog.current?.showModal();
      dialog.current?.querySelector<HTMLElement>("#combine-files")?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!stitch || images.length < 2) return;
    let cancelled = false;
    detectOverlaps(images).then(
      (found) => !cancelled && setDetected({ images, overlaps: found }),
      () => !cancelled && setDetected({ images, overlaps: [] }),
    );
    return () => {
      cancelled = true;
    };
  }, [images, stitch]);

  const key = JSON.stringify(options);
  useEffect(() => {
    if (!images.length) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      renderCombined(JSON.parse(key)).then(
        (result) => !cancelled && setPreview({ ...result, url: URL.createObjectURL(result.blob) }),
        () => !cancelled && setMessage("Could not render the image."),
      );
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, images.length]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview.url), [preview]);

  function dismiss() {
    dialog.current?.close();
    close();
    const target = trigger.current;
    (target instanceof HTMLElement && target.isConnected && target !== document.body
      ? target
      : document.getElementById("combine-images")
    )?.focus();
  }

  async function add(files: File[]) {
    const pictures = files.filter((file) => file.type.startsWith("image/"));
    if (!pictures.length) return files.length && setMessage("Choose image files.");
    const room = MAX_IMAGES - images.length;
    const loaded = await Promise.allSettled(pictures.slice(0, Math.max(0, room)).map(read));
    const added = loaded.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
    setImages((value) => [...value, ...added].slice(0, MAX_IMAGES));
    const notes = [];
    if (pictures.length > room) notes.push(`Up to ${MAX_IMAGES} screenshots can be combined; ${pictures.length - Math.max(0, room)} left out.`);
    if (added.length < Math.min(pictures.length, Math.max(0, room))) notes.push("Some files could not be read.");
    setMessage(notes.join(" "));
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= images.length || from === to) return;
    setImages((value) => {
      const next = [...value];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }

  function remove(index: number) {
    URL.revokeObjectURL(images[index].src);
    setImages((value) => value.filter((_, i) => i !== index));
    setMessage("");
    if (images.length === 1) setPreview(undefined);
  }

  async function use() {
    if (useEditorStore.getState().image && !window.confirm("Replace your current work with the combined image?")) return;
    // Render from the current options: the debounced preview may lag a click behind.
    const { blob } = await renderCombined(options);
    useEditorStore.getState().setImage(URL.createObjectURL(blob), false);
    useEditorStore.setState({ name: "Combined screenshots" });
    dismiss();
  }

  const field = "bg-panel border border-panel-border rounded-md p-1.5 w-full min-w-0";
  const iconButton = "grid place-items-center w-8 h-8 rounded-md border border-panel-border disabled:opacity-40";
  const shown = preview && images.length ? preview : undefined;
  return (
    <dialog
      className="studio-commands library combine"
      aria-labelledby="combine-title"
      ref={dialog}
      style={{ width: "min(94vw, 1040px)", maxHeight: "88dvh", margin: "6dvh auto auto" }}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onPaste={(event) => {
        const files = Array.from(event.clipboardData.files);
        if (files.length) {
          event.preventDefault();
          add(files);
        }
      }}
    >
      <div className="p-4 flex justify-between items-center border-b border-panel-border">
        <h2 id="combine-title" className="font-semibold text-sm">
          Combine screenshots
        </h2>
        <button title="Close combine" aria-label="Close combine" onClick={dismiss}>
          <X size={16} />
        </button>
      </div>
      <div className="overflow-auto p-4 grid gap-3 grid-cols-1 md:grid-cols-2">
        <div className="grid gap-3 content-start grid-cols-1 min-w-0">
          <label
            className="grid gap-1 rounded-md border border-dashed border-panel-border p-3"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              if (!event.dataTransfer.files.length) return;
              event.preventDefault();
              add(Array.from(event.dataTransfer.files));
            }}
          >
            <span className="text-muted">Screenshots (drop, paste or choose up to {MAX_IMAGES})</span>
            <input
              id="combine-files"
              type="file"
              accept="image/*"
              multiple
              className={field + " text-xs"}
              onChange={(event) => {
                add(Array.from(event.target.files ?? []));
                event.target.value = "";
              }}
            />
          </label>
          {images.length > 0 && (
            <ol aria-label="Screenshots in order" className="grid gap-1 grid-cols-1 min-w-0">
              {images.map((image, i) => (
                <li
                  key={image.src}
                  draggable
                  onDragStart={() => setDragging(i)}
                  onDragOver={(event) => dragging !== null && event.preventDefault()}
                  onDrop={(event) => {
                    if (dragging === null) return;
                    event.preventDefault();
                    move(dragging, i);
                    setDragging(null);
                  }}
                  className="flex items-center gap-2 rounded-md border border-panel-border p-1"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local blob thumbnail */}
                  <img src={image.src} alt="" width={40} height={28} className="w-10 h-7 object-cover rounded-sm shrink-0" />
                  <span className="flex-1 min-w-0 truncate text-xs">
                    {i + 1}. {image.name} <span className="text-muted">{image.width}×{image.height}</span>
                  </span>
                  <button className={iconButton} aria-label={`Move ${image.name} up`} title="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}>
                    <ArrowUp size={14} />
                  </button>
                  <button
                    className={iconButton}
                    aria-label={`Move ${image.name} down`}
                    title="Move down"
                    disabled={i === images.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button className={iconButton} aria-label={`Remove ${image.name}`} title="Remove" onClick={() => remove(i)}>
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Layout</span>
              <select
                className={field}
                value={settings.layout}
                onChange={(event) => {
                  const layout = event.target.value as CombineLayout;
                  set({ layout, fit: layouts[layout].fit });
                }}
              >
                {Object.entries(layouts).map(([value, entry]) => (
                  <option key={value} value={value}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Fit</span>
              <select className={field} value={settings.fit} onChange={(event) => set({ fit: event.target.value as CombineFit })}>
                {Object.entries(fits).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Align</span>
              <select className={field} value={settings.align} onChange={(event) => set({ align: event.target.value as CombineAlign })}>
                {Object.entries(aligns).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            {!stitch && (
              <label className="grid gap-1 min-w-0">
                <span className="text-muted">Gap (px)</span>
                <input
                  type="number"
                  min={0}
                  max={400}
                  className={field}
                  value={settings.gap}
                  onChange={(event) => set({ gap: Math.min(400, Math.max(0, Number(event.target.value) || 0)) })}
                />
              </label>
            )}
            {!stitch && (
              <label className="grid gap-1 min-w-0">
                <span className="text-muted">Corner radius (px)</span>
                <input
                  type="number"
                  min={0}
                  max={200}
                  className={field}
                  value={settings.corner}
                  onChange={(event) => set({ corner: Math.min(200, Math.max(0, Number(event.target.value) || 0)) })}
                />
              </label>
            )}
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Background colour</span>
              <input
                type="color"
                className={field + " h-9"}
                disabled={settings.background === "transparent"}
                value={settings.background === "transparent" ? "#ffffff" : settings.background}
                onChange={(event) => set({ background: event.target.value })}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 items-center">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.background === "transparent"}
                onChange={(event) => set({ background: event.target.checked ? "transparent" : "#ffffff" })}
              />
              Transparent background
            </label>
            {!stitch && (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={settings.divider} onChange={(event) => set({ divider: event.target.checked })} />
                Divider
              </label>
            )}
            {settings.layout === "before-after" && (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={settings.labels} onChange={(event) => set({ labels: event.target.checked })} />
                Labels
              </label>
            )}
            {stitch && (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={settings.trim} onChange={(event) => set({ trim: event.target.checked })} />
                Trim overlap
              </label>
            )}
          </div>
          {settings.layout === "before-after" && settings.labels && (
            <div className="grid grid-cols-2 gap-3">
              {(["First caption", "Second caption"] as const).map((name, i) => (
                <label key={name} className="grid gap-1 min-w-0">
                  <span className="text-muted">{name}</span>
                  <input
                    className={field}
                    maxLength={40}
                    value={settings.captions[i]}
                    onChange={(event) => {
                      const captions: [string, string] = [...settings.captions];
                      captions[i] = event.target.value;
                      set({ captions });
                    }}
                  />
                </label>
              ))}
            </div>
          )}
          {stitch && images.length > 1 && (
            <p id="combine-overlap" className="text-muted text-xs">
              {settings.trim
                ? "Detected overlap: " + images.slice(1).map((_, i) => `${overlaps[i] ?? 0} px`).join(", ")
                : "Overlap trimming is off."}
            </p>
          )}
        </div>
        <div className="grid gap-3 content-start">
          <div
            className="rounded-md border border-panel-border p-3 grid place-items-center overflow-auto max-h-[52dvh] min-h-24"
            style={{ background: "repeating-conic-gradient(#8881 0 25%, transparent 0 50%) 0 0 / 16px 16px" }}
          >
            {shown ? (
              /* eslint-disable-next-line @next/next/no-img-element -- local blob preview */
              <img src={shown.url} alt="Preview of the combined image" width={shown.width} height={shown.height} className="max-w-full h-auto" />
            ) : (
              <span className="text-muted">Add two or more screenshots.</span>
            )}
          </div>
          <p role="status" id="combine-status" className="text-muted">
            {shown ? `${shown.width} × ${shown.height} px` : images.length ? "Rendering…" : "No screenshots yet."}
            {shown?.notice ? " · " + shown.notice : ""}
            {message ? " · " + message : ""}
          </p>
          <button className="bg-accent text-white p-2 rounded-md" disabled={!shown} onClick={use}>
            Use in editor
          </button>
        </div>
      </div>
    </dialog>
  );
}
