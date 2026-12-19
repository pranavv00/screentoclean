import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { allSizes, sizeGroups } from "@/data/sizes";
import { exportBatch, exportSizes, MAX_FILES, type ExportSettings, type Failure } from "@/lib/batch";
import { outputSize } from "@/lib/imageAdjustments";

export type BatchMode = "sizes" | "batch";

function save(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.download = name;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}

export default function BatchExport({
  mode,
  settings,
  close,
}: {
  mode: BatchMode;
  settings: ExportSettings;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const active = useRef<AbortController | null>(null);
  const [chosen, setChosen] = useState(() => allSizes.map((size) => sizeGroups[0].sizes.includes(size)));
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failures, setFailures] = useState<Failure[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const frame = requestAnimationFrame(() => dialog.current?.showModal());
    return () => {
      cancelAnimationFrame(frame);
      active.current?.abort();
    };
  }, []);

  function dismiss() {
    active.current?.abort();
    dialog.current?.close();
    close();
  }

  function choose(list: FileList | null) {
    const images = [...(list ?? [])].filter((file) => file.type.startsWith("image/"));
    setFiles(images.slice(0, MAX_FILES));
    setFailures([]);
    setStatus(images.length > MAX_FILES ? `Only the first ${MAX_FILES} images are used.` : "");
  }

  async function start() {
    const controller = new AbortController();
    active.current = controller;
    setFailures([]);
    setStatus("");
    const report = (done: number, total: number) => setProgress({ done, total });
    try {
      if (mode === "sizes") {
        const sizes = allSizes.filter((_, index) => chosen[index]);
        const result = await exportSizes(sizes, settings, controller.signal, report);
        if (controller.signal.aborted) return;
        save(result.blob, result.name);
        setStatus(`Downloaded ${sizes.length} sizes.`);
      } else {
        const result = await exportBatch(files, settings, controller.signal, report);
        if (controller.signal.aborted) return;
        if (result.blob) save(result.blob, result.name);
        setFailures(result.failures);
        setStatus(
          result.blob
            ? `Downloaded ${files.length - result.failures.length} of ${files.length} screenshots.`
            : "No screenshot could be exported.",
        );
      }
    } catch (error) {
      setStatus(
        controller.signal.aborted ? "Cancelled. Nothing was downloaded." : error instanceof Error ? error.message : "Export failed.",
      );
    } finally {
      if (active.current === controller) active.current = null;
      setProgress(null);
    }
  }

  const running = !!progress;
  const ready = mode === "sizes" ? chosen.some(Boolean) : files.length > 0;
  const title = mode === "sizes" ? "Export all sizes" : "Batch export screenshots";
  return (
    <dialog
      className="studio-commands library"
      aria-labelledby="batch-export-title"
      ref={dialog}
      style={{ width: "min(94vw, 520px)", maxHeight: "88dvh", margin: "8dvh auto auto" }}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <div className="p-4 flex justify-between items-center border-b border-panel-border">
        <h2 id="batch-export-title" className="font-semibold text-sm">
          {title}
        </h2>
        <button title="Close" aria-label="Close batch export" onClick={dismiss}>
          <X size={16} />
        </button>
      </div>
      <div className="p-4 space-y-3 text-xs overflow-auto">
        <p className="text-muted">
          {settings.format.toUpperCase()}
          {settings.format !== "png" && ` · quality ${settings.quality}%`} · one ZIP download.
        </p>
        {mode === "sizes" ? (
          <fieldset disabled={running} className="space-y-1">
            <legend className="sr-only">Sizes</legend>
            {sizeGroups.map(({ group, sizes }) => {
              const indexes = sizes.map((size) => allSizes.indexOf(size));
              const all = indexes.every((index) => chosen[index]);
              return (
                <div key={group} className="space-y-1">
                  <label className="flex items-center gap-2 font-semibold pt-1">
                    <input
                      type="checkbox"
                      className="accent-accent"
                      aria-label={`Select all ${group}`}
                      checked={all}
                      onChange={() => setChosen((list) => list.map((value, i) => (indexes.includes(i) ? !all : value)))}
                    />
                    {group}
                  </label>
                  {sizes.map((size, n) => {
                    const index = indexes[n];
                    const { width, height } = outputSize(size.ratio)!;
                    return (
                      <label key={size.name} className="flex items-center gap-2 pl-5">
                        <input
                          type="checkbox"
                          className="accent-accent"
                          checked={chosen[index]}
                          onChange={(event) =>
                            setChosen((list) => list.map((value, i) => (i === index ? event.target.checked : value)))
                          }
                        />
                        {size.name}
                        <span className="text-muted ml-auto">
                          {width}×{height}
                        </span>
                      </label>
                    );
                  })}
                </div>
              );
            })}
          </fieldset>
        ) : (
          <>
            <p>
              Each screenshot gets the current background, padding, frame, border, watermark, shadow, position and
              canvas size. Annotations, crop and colour adjustments from this project are not applied.
            </p>
            <label
              className="block rounded-lg border border-dashed border-panel-border p-4 text-center cursor-pointer focus-within:ring-2 focus-within:ring-accent"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (!running) choose(event.dataTransfer.files);
              }}
            >
              {files.length ? `${files.length} screenshot${files.length > 1 ? "s" : ""} chosen` : `Choose or drop up to ${MAX_FILES} images`}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={running}
                aria-label="Screenshots to batch export"
                className="sr-only"
                onChange={(event) => choose(event.target.files)}
              />
            </label>
          </>
        )}
        {progress && (
          <progress className="w-full accent-accent" aria-label="Export progress" max={progress.total} value={progress.done} />
        )}
        {status && <p role="status">{status}</p>}
        {failures.length > 0 && (
          <ul aria-label="Skipped files" className="text-red-500 space-y-1">
            {failures.map((failure, index) => (
              <li key={index}>
                {failure.name}: {failure.reason}
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          {running ? (
            <button key="cancel" className="rounded-md border border-panel-border px-3 py-1.5" onClick={() => active.current?.abort()}>
              Cancel
            </button>
          ) : (
            <button
              key="start"
              className="rounded-md bg-accent text-white px-3 py-1.5 disabled:opacity-50"
              disabled={!ready}
              onClick={start}
            >
              Download ZIP
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
