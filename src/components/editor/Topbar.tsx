"use client";

import { outputSize } from "@/lib/imageAdjustments";
import { decodeImage, layoutHeadline } from "@/lib/composition";
import Library from "./Library";
import type { BatchMode } from "./BatchExport";
import type { ExportSettings } from "@/lib/batch";
import Link from "next/link";
import { ChevronDown, Copy, Download, Scan, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useEditorStore, type ExportFormat } from "@/store/useEditorStore";
import type { GifSettings } from "@/lib/videoExport";
import type { PdfPage } from "@/lib/pdf";
import ShareMenu from "./ShareMenu";

const untitled = "Untitled project";

function download(blob: Blob, name: string) {
  const extension = blob.type.split("/")[1];
  const link = document.createElement("a");
  link.download = (name.trim().replace(/[\\/:*?"<>|]/g, "-") || untitled) + "." + extension;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}

/** Export settings for the composition laid out in `preview`. Batch export passes a hidden clone and another ratio. */
export async function compositionOptions(
  preview: HTMLElement,
  frame: HTMLElement,
  aspectRatio = useEditorStore.getState().aspectRatio,
) {
  const state = useEditorStore.getState();
  const { watermark, border, shadowStyle, transform, backgroundBlur, frameTitle } = state;
  const { videoMuted, clip, backgroundValue, backgroundType, rounded, shadow, browserFrame, deviceMockup } = state;
  const { autoZoomEnabled, autoZoomKeyframes } = state;
  let backgroundImage: HTMLImageElement | undefined;
  if (backgroundType === "image") {
    backgroundImage = new Image();
    backgroundImage.src = backgroundValue;
    await backgroundImage.decode();
  }
  return {
    includeAudio: !videoMuted,
    clip,
    width: preview.offsetWidth,
    height: preview.offsetHeight,
    frameWidth: frame.offsetWidth,
    frameHeight: frame.offsetHeight,
    padding: parseFloat(getComputedStyle(preview).paddingLeft),
    background: backgroundValue,
    backgroundType,
    rounded,
    shadow,
    browserFrame,
    deviceMockup,
    aspectRatio,
    autoZoomKeyframes: autoZoomEnabled ? autoZoomKeyframes : undefined,
    watermark,
    border,
    shadowStyle,
    transform,
    tilt: state.tilt,
    logo: state.logo,
    logoImage: await decodeImage(state.logo?.src),
    backgroundBlur,
    backgroundImage,
    frameTitle,
    deviceBezel: state.deviceBezel,
    headline: state.headline,
    headlineLayout: layoutHeadline(
      state.headline,
      preview.offsetWidth,
      parseFloat(getComputedStyle(preview).paddingLeft),
    ),
  };
}

async function toPdf(jpeg: Blob, name: string, page: PdfPage) {
  const { jpegToPdf } = await import("@/lib/pdf");
  const bytes = jpegToPdf(new Uint8Array(await jpeg.arrayBuffer()), name.trim() || untitled, page);
  return new Blob([bytes], { type: "application/pdf" });
}

export default function Topbar({
  tools,
  image,
  batch,
}: {
  tools: React.ReactNode;
  image: string | null;
  batch?: (mode: BatchMode, settings: ExportSettings) => void;
}) {
  const {
    isVideo,
    videoMuted,
    setVideoPlaying,
    exportFormat,
    setExportFormat,
    isScreenRecording,
    setIsRecording,
    recordingProgress,
    setRecordingProgress,
    aspectRatio,
  } = useEditorStore();
  const name = useEditorStore((state) => state.name);
  const setName = (name: string) => useEditorStore.setState({ name });
  const [webp, setWebp] = useState(true);
  const [scale, setScale] = useState(2);
  const custom = outputSize(aspectRatio);
  const dimensions = custom ? `${custom.width}×${custom.height}` : `${scale}×`;
  const [quality, setQuality] = useState(95);
  const [pdf, setPdf] = useState<PdfPage | null>(null);
  const shownFormat = pdf ? "pdf" : exportFormat;
  const [status, setStatus] = useState("");
  const [job, setJob] = useState<"video" | "image" | "copy" | null>(null);
  const [videoFormat, setVideoFormat] = useState<"video" | "gif">("video");
  const [gif, setGif] = useState<GifSettings>({ fps: 15, maxWidth: 640 });
  const active = useRef<AbortController | null>(null);
  const disabled = !!job || !image || isScreenRecording;

  useEffect(() => {
    return () => active.current?.abort();
  }, [image]);

  useEffect(() => {
    if (!status) return;
    const timeout = setTimeout(() => setStatus(""), 6000);
    return () => clearTimeout(timeout);
  }, [status]);

  async function runExport(copy = false) {
    if (disabled || !image || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setStatus("");
    setJob(copy ? "copy" : isVideo ? "video" : "image");
    try {
      const preview = document.getElementById("screenshot-preview");
      const media = preview?.querySelector("img,video");
      const frame = media?.parentElement;
      if (!preview || !frame || media?.getAttribute("src") !== image)
        throw new Error("Wait for the preview to load, then try again.");
      const options = await compositionOptions(preview, frame);
      const engine = import("@/lib/videoExport");
      if (isVideo) {
        setVideoPlaying(false);
        setIsRecording(true);
        setRecordingProgress(0);
        const { exportVideo, exportGif } = await engine;
        signal.throwIfAborted();
        const blob =
          videoFormat === "gif"
            ? await exportGif(image, options, gif, signal, setRecordingProgress)
            : await exportVideo(image, options, signal, setRecordingProgress);
        if (!signal.aborted) download(blob, name);
      } else if (media instanceof HTMLImageElement) {
        const blob = engine.then(({ exportImage }) =>
          exportImage(media, options, copy ? "png" : exportFormat, scale, quality / 100),
        );
        if (copy && navigator.clipboard?.write && window.ClipboardItem) {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          setStatus("PNG copied to clipboard.");
        } else if (copy) {
          await blob;
          setStatus("Clipboard access unavailable. Download a PNG instead.");
        } else {
          const result = await blob;
          if (!signal.aborted) download(pdf ? await toPdf(result, name, pdf) : result, name);
        }
      }
    } catch (error) {
      if (!signal.aborted) {
        setStatus(
          copy
            ? "Copy failed. Allow clipboard access or download a PNG."
            : error instanceof Error && !(error instanceof DOMException)
              ? error.message
              : "Export failed. Check your media or try a smaller canvas.",
        );
      }
    } finally {
      if (isVideo) setIsRecording(false);
      active.current = null;
      setJob(null);
    }
  }

  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-1 border-b border-panel-border bg-panel px-2 text-xs font-medium text-foreground sm:gap-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
        <Link
          aria-label="ScreenToClean home"
          title="Back to ScreenToClean"
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-md text-sm font-semibold tracking-tight"
        >
          <span className="grid size-8 place-items-center rounded-[9px] bg-accent text-white">
            <Scan size={21} strokeWidth={2.5} />
          </span>
          <span className="hidden xl:inline">ScreenToClean</span>
        </Link>
        <Library />
        <input
          aria-label="Project name"
          title="Rename project and export file"
          className="h-8 w-36 min-w-0 truncate rounded-md px-1.5 hover:bg-foreground/5 focus:bg-foreground/5"
          value={name}
          maxLength={80}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => setName(name.trim() || untitled)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </div>
      {tools}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {!isVideo && (
          <div className="flex items-center">
            <button
              onClick={() => runExport(true)}
              disabled={disabled}
              aria-label="Copy"
              title="Copy PNG to clipboard"
              className="flex h-8 items-center gap-2 rounded-md px-2 hover:bg-foreground/5 disabled:opacity-50"
            >
              {job === "copy" ? <Loader2 size={15} className="animate-spin" /> : <Copy size={15} />}
              <span className="hidden sm:inline">Copy</span>
            </button>
            {image && (
              <ShareMenu
                image={image}
                name={name}
                scale={scale}
                disabled={disabled}
                copyPng={() => runExport(true)}
                setStatus={setStatus}
              />
            )}
          </div>
        )}
        {job === "video" ? (
          <button
            onClick={() => active.current?.abort()}
            className="flex h-8 items-center gap-1 rounded-md border border-panel-border px-2"
          >
            <X size={14} />
            Cancel {recordingProgress > 0 && recordingProgress + "%"}
          </button>
        ) : (
          <div className="flex items-center rounded-md bg-accent text-white">
            <button
              id="export-action"
              onClick={() => runExport()}
              disabled={disabled}
              title={isVideo ? "Keep this tab visible during export." : "Download image"}
              className="flex h-8 items-center gap-1.5 rounded-md px-2 enabled:hover:bg-black/10 disabled:opacity-60 sm:px-3"
            >
              {job === "image" ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Download size={15} className="hidden sm:block" />
              )}
              {isVideo ? (videoFormat === "gif" ? "Export GIF" : "Export video") : "Export"}
              {isVideo && (
                <span className="hidden text-[10px] sm:inline">
                  {videoFormat === "gif" ? `${gif.fps} fps · ${gif.maxWidth}px` : videoMuted ? "Silent" : "Audio on"}
                </span>
              )}
            </button>
            {isVideo && (
              <>
                <button
                  popoverTarget="video-settings"
                  aria-label={`Video format ${videoFormat === "gif" ? "GIF" : "MP4 or WebM"}`}
                  title="Video format"
                  className="flex h-8 items-center rounded-r-md border-l border-white/30 px-2 hover:bg-black/10"
                >
                  <ChevronDown size={14} />
                </button>
                <div
                  id="video-settings"
                  popover="auto"
                  className="fixed inset-auto top-14 right-2 m-0 w-60 space-y-4 rounded-xl border border-panel-border bg-panel p-4 text-foreground shadow-xl sm:right-4"
                >
                  <label className="flex items-center justify-between">
                    Format
                    <select
                      className="rounded-md border border-panel-border bg-panel p-1"
                      value={videoFormat}
                      onChange={(event) => setVideoFormat(event.target.value as "video" | "gif")}
                    >
                      <option value="video">Video</option>
                      <option value="gif">GIF</option>
                    </select>
                  </label>
                  {videoFormat === "gif" && (
                    <>
                      <label className="flex items-center justify-between">
                        Frame rate
                        <select
                          className="rounded-md border border-panel-border bg-panel p-1"
                          value={gif.fps}
                          onChange={(event) => setGif({ ...gif, fps: Number(event.target.value) as GifSettings["fps"] })}
                        >
                          {[10, 15, 20].map((n) => (
                            <option value={n} key={n}>
                              {n} fps
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center justify-between">
                        Max width
                        <select
                          className="rounded-md border border-panel-border bg-panel p-1"
                          value={gif.maxWidth}
                          onChange={(event) =>
                            setGif({ ...gif, maxWidth: Number(event.target.value) as GifSettings["maxWidth"] })
                          }
                        >
                          {[480, 640, 800].map((n) => (
                            <option value={n} key={n}>
                              {n}px
                            </option>
                          ))}
                        </select>
                      </label>
                      <p className="text-muted">GIFs are silent and loop forever.</p>
                    </>
                  )}
                </div>
              </>
            )}
            {!isVideo && (
              <>
                <button
                  onClick={() => {
                    const probe = document.createElement("canvas");
                    probe.width = probe.height = 1;
                    setWebp(probe.toDataURL("image/webp").startsWith("data:image/webp"));
                  }}
                  popoverTarget="image-settings"
                  aria-label={`Image settings ${shownFormat.toUpperCase()} · ${dimensions}`}
                  title="Image settings"
                  className="flex h-8 items-center gap-1 rounded-r-md border-l border-white/30 px-2 hover:bg-black/10"
                >
                  <span className="hidden uppercase sm:block">
                    {shownFormat} · {dimensions}
                  </span>
                  <ChevronDown size={14} />
                </button>
                <div
                  id="image-settings"
                  popover="auto"
                  className="fixed inset-auto top-14 right-2 m-0 w-60 space-y-4 rounded-xl border border-panel-border bg-panel p-4 text-foreground shadow-xl sm:right-4"
                >
                  <p className="text-sm font-semibold">Image settings</p>
                  <label className="flex items-center justify-between">
                    Image format
                    <select
                      className="rounded-md border border-panel-border bg-panel p-1"
                      value={shownFormat}
                      onChange={(event) => {
                        const value = event.target.value;
                        setPdf(value === "pdf" ? (pdf ?? "image") : null);
                        setExportFormat(value === "pdf" ? "jpeg" : (value as ExportFormat));
                      }}
                    >
                      <option value="png">PNG</option>
                      <option value="jpeg">JPEG</option>
                      <option disabled={!webp} value="webp">
                        {webp ? "WebP" : "WebP unavailable"}
                      </option>
                      <option value="pdf">PDF</option>
                    </select>
                  </label>
                  {pdf && (
                    <label className="flex items-center justify-between">
                      PDF page
                      <select
                        className="rounded-md border border-panel-border bg-panel p-1"
                        value={pdf}
                        onChange={(event) => setPdf(event.target.value as PdfPage)}
                      >
                        <option value="image">Image size</option>
                        <option value="a4">A4, fit</option>
                        <option value="letter">Letter, fit</option>
                      </select>
                    </label>
                  )}
                  {custom ? (
                    <p>Output size · {dimensions} px</p>
                  ) : (
                    <label className="flex items-center justify-between">
                      Output scale
                      <select
                        className="rounded-md border border-panel-border bg-panel p-1"
                        value={scale}
                        onChange={(event) => setScale(Number(event.target.value))}
                      >
                        {[1, 2, 3].map((n) => (
                          <option value={n} key={n}>
                            {n}×
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {exportFormat !== "png" && (
                    <label className="block">
                      Quality · {quality}%
                      <input
                        type="range"
                        min="1"
                        max="100"
                        className="mt-1 block w-full accent-accent"
                        value={quality}
                        onChange={(event) => setQuality(Number(event.target.value))}
                      />
                    </label>
                  )}
                  {exportFormat === "jpeg" && (
                    <p className="text-muted">
                      {pdf ? "PDF embeds a JPEG and" : "JPEG"} fills transparent areas with white.
                    </p>
                  )}
                  {(["sizes", "batch"] as const).map((mode) => (
                    <button
                      key={mode}
                      id={"export-" + mode}
                      popoverTarget="image-settings"
                      popoverTargetAction="hide"
                      disabled={disabled || !batch}
                      onClick={() => batch?.(mode, { format: exportFormat, scale, quality })}
                      className="block w-full rounded-md border border-panel-border px-2 py-1.5 text-left hover:bg-foreground/5 disabled:opacity-50"
                    >
                      {mode === "sizes" ? "Export all sizes…" : "Batch export…"}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
      <div
        id="export-status"
        role="status"
        className="fixed top-16 right-2 z-50 max-w-[min(90vw,22rem)] rounded-lg border border-panel-border bg-panel px-4 py-3 shadow-lg empty:hidden"
      >
        {status}
      </div>
    </div>
  );
}
