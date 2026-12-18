import { compositionOptions } from "@/components/editor/Topbar";
import { frameKind } from "@/lib/composition";
import { outputSize } from "@/lib/imageAdjustments";
import { exportImage } from "@/lib/videoExport";
import { zip, type ZipEntry } from "@/lib/zip";
import { useEditorStore, type AspectRatio, type ExportFormat } from "@/store/useEditorStore";

export type ExportSettings = { format: ExportFormat; scale: number; quality: number };
export type Progress = (done: number, total: number) => void;
export type Failure = { name: string; reason: string };

export const MAX_FILES = 30;
/** Decoded sources stay in memory while the batch runs: 4 bytes a pixel, so this caps them near 600 MB. */
export const MAX_PIXELS = 150_000_000;

const extension = (format: ExportFormat) => format;
const safe = (name: string) => name.trim().replace(/[\\/:*?"<>|]/g, "-") || "Untitled project";
export const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function livePreview() {
  const preview = document.getElementById("screenshot-preview");
  const media = preview?.querySelector("img");
  if (!preview || !media?.complete || !media.naturalWidth) throw new Error("Wait for the preview to load, then try again.");
  return { preview, media };
}

/**
 * Lays out a hidden copy of the live preview in the same CSS container, restyled for another ratio or source.
 * The editor never changes, and the measurements match what the live preview would show for that choice.
 * The size and padding formulas mirror CanvasArea's `pad` and `size`.
 */
function measureAs(ratio: AspectRatio, source: { width: number; height: number }) {
  const { preview } = livePreview();
  const { padding, deviceMockup, browserFrame } = useEditorStore.getState();
  const clone = preview.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  clone.setAttribute("aria-hidden", "true");
  clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  Object.assign(clone.style, { position: "absolute", visibility: "hidden", pointerEvents: "none", left: "0", top: "0" });
  const fixed = ratio === "auto" ? (deviceMockup === "none" ? null : "16/9") : ratio.replace("custom:", "");
  const kind = frameKind(browserFrame);
  const header = kind === "arc" ? 40 : kind === "none" ? 0 : 32;
  const pad = fixed
    ? `min(${padding}px, 0.18 * min(100cqw, 100cqh * (${fixed})), 0.18 * min(100cqw / (${fixed}), 100cqh))`
    : `min(${padding}px, 18cqw, 18cqh)`;
  const mediaRatio = source.width / source.height;
  clone.style.padding = pad;
  if (fixed) {
    clone.style.aspectRatio = fixed;
    clone.style.width = `min(100cqw, 100cqh * ${fixed})`;
    clone.style.height = "";
  } else {
    clone.style.aspectRatio = "";
    clone.style.width = `min(100cqw, ${source.width}px + 2 * ${pad}, (100cqh - 2 * ${pad} - ${header}px) * ${mediaRatio} + 2 * ${pad})`;
    clone.style.height = `min(100cqh, ${source.height + header}px + 2 * ${pad}, (100cqw - 2 * ${pad}) / ${mediaRatio} + 2 * ${pad} + ${header}px)`;
  }
  preview.parentElement!.append(clone);
  const frame = clone.querySelector("img,video")?.parentElement;
  if (!frame) {
    clone.remove();
    throw new Error("Preview layout unavailable.");
  }
  return { clone, frame, dispose: () => clone.remove() };
}

async function render(image: HTMLImageElement, ratio: AspectRatio, source: HTMLImageElement, settings: ExportSettings) {
  const { clone, frame, dispose } = measureAs(ratio, { width: source.naturalWidth, height: source.naturalHeight });
  try {
    const options = await compositionOptions(clone, frame, ratio);
    return await exportImage(image, options, settings.format, settings.scale, settings.quality / 100);
  } finally {
    dispose();
  }
}

const bytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

/** Every chosen social size of the current screenshot, edits included, as `<project>-sizes.zip`. */
export async function exportSizes(
  sizes: { name: string; ratio: AspectRatio }[],
  settings: ExportSettings,
  signal: AbortSignal,
  progress: Progress,
) {
  const project = safe(useEditorStore.getState().name);
  const { media } = livePreview();
  const entries: ZipEntry[] = [];
  for (const [index, size] of sizes.entries()) {
    signal.throwIfAborted();
    progress(index, sizes.length);
    const { width, height } = outputSize(size.ratio)!;
    const blob = await render(media, size.ratio, media, settings);
    entries.push({ name: `${project}-${slug(size.name)}-${width}x${height}.${extension(settings.format)}`, data: await bytes(blob) });
  }
  signal.throwIfAborted();
  progress(sizes.length, sizes.length);
  return { blob: zip(entries), name: `${project}-sizes.zip` };
}

/** Unique archive names from the source file names: `shot.png`, `shot-2.png`, … */
export function uniqueNames(files: string[], format: ExportFormat) {
  const seen = new Map<string, number>();
  return files.map((file) => {
    const stem = safe(file.replace(/\.[^.]*$/, ""));
    const key = stem.toLowerCase();
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return `${stem}${count > 1 ? "-" + count : ""}.${extension(format)}`;
  });
}

/** Each file with the current style but none of the project's annotations or crop, as `<project>-batch.zip`. */
export async function exportBatch(files: File[], settings: ExportSettings, signal: AbortSignal, progress: Progress) {
  const { aspectRatio, name } = useEditorStore.getState();
  livePreview();
  const names = uniqueNames(
    files.map((file) => file.name),
    settings.format,
  );
  const entries: ZipEntry[] = [];
  const failures: Failure[] = [];
  let pixels = 0;
  for (const [index, file] of files.entries()) {
    signal.throwIfAborted();
    progress(index, files.length);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode().catch(() => {
        throw new Error("Not a readable image.");
      });
      pixels += image.naturalWidth * image.naturalHeight;
      if (pixels > MAX_PIXELS) throw new Error("Skipped: the batch is over 150 megapixels in total.");
      const blob = await render(image, aspectRatio, image, settings);
      entries.push({ name: names[index], data: await bytes(blob) });
    } catch (error) {
      if (signal.aborted) throw error;
      failures.push({ name: file.name, reason: error instanceof Error ? error.message : "Export failed." });
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  signal.throwIfAborted();
  progress(files.length, files.length);
  return { blob: entries.length ? zip(entries) : null, name: `${safe(name)}-batch.zip`, failures };
}
