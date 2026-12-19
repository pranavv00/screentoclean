"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  canShareFiles,
  dataUri,
  fileName,
  htmlImage,
  largeDataUri,
  markdown,
  openInTab,
  printImage,
} from "@/lib/share";
import { compositionOptions } from "./Topbar";

type Support = { share: boolean; image: boolean; text: boolean };

/** Renders the current composition as a PNG at the chosen export scale. */
async function renderPng(image: string, scale: number) {
  const preview = document.getElementById("screenshot-preview");
  const media = preview?.querySelector("img");
  const frame = media?.parentElement;
  if (!preview || !frame || media?.getAttribute("src") !== image)
    throw new Error("Wait for the preview to load, then try again.");
  const [{ exportImage }, options] = await Promise.all([
    import("@/lib/videoExport"),
    compositionOptions(preview, frame),
  ]);
  return exportImage(media, options, "png", scale, 1);
}

const megabytes = (length: number) => (length / 1024 / 1024).toFixed(1) + " MB";

export default function ShareMenu({
  image,
  name,
  scale,
  disabled,
  copyPng,
  setStatus,
}: {
  image: string;
  name: string;
  scale: number;
  disabled: boolean;
  copyPng: () => void;
  setStatus: (status: string) => void;
}) {
  const [support, setSupport] = useState<Support>({
    share: false,
    image: false,
    text: false,
  });
  const [busy, setBusy] = useState(false);
  const png = fileName(name, "png");

  async function run(action: (blob: () => Promise<Blob>) => Promise<string>, failure: string) {
    document.getElementById("share-menu")?.hidePopover();
    setBusy(true);
    try {
      setStatus(await action(() => renderPng(image, scale)));
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setStatus(failure);
    } finally {
      setBusy(false);
    }
  }

  async function copyText(make: (uri: string) => string, what: string) {
    await run(async (blob) => {
      const uri = await dataUri(await blob());
      await navigator.clipboard.writeText(make(uri));
      const size = megabytes(uri.length);
      return uri.length > largeDataUri
        ? `${what} copied (${size}). Many apps reject data URIs this large; download the file instead.`
        : `${what} copied (${size}).`;
    }, `Copy failed. Allow clipboard access or download the image.`);
  }

  const items: { label: string; show: boolean; onClick: () => void }[] = [
    {
      label: "Share…",
      show: support.share,
      onClick: () =>
        run(async (blob) => {
          await navigator.share({
            files: [new File([await blob()], png, { type: "image/png" })],
            title: name,
          });
          return "Shared.";
        }, "Sharing failed. Download the image instead."),
    },
    {
      label: "Copy as PNG",
      show: support.image,
      onClick: () => {
        document.getElementById("share-menu")?.hidePopover();
        copyPng();
      },
    },
    {
      label: "Copy as data URI",
      show: support.text,
      onClick: () => copyText((uri) => uri, "Data URI"),
    },
    {
      label: "Copy Markdown",
      show: support.text,
      onClick: () => copyText((uri) => markdown(name, uri), "Markdown"),
    },
    {
      label: "Copy HTML <img>",
      show: support.text,
      onClick: () => copyText((uri) => htmlImage(name, uri), "HTML"),
    },
    {
      label: "Copy file name",
      show: support.text,
      onClick: () =>
        run(async () => {
          await navigator.clipboard.writeText(png);
          return `Copied “${png}”.`;
        }, "Copy failed. Allow clipboard access."),
    },
    {
      label: "Open in new tab",
      show: true,
      onClick: () =>
        run(
          async (blob) =>
            openInTab(await blob())
              ? "Opened in a new tab. Drag the image into any app."
              : "Allow pop-ups to open the image.",
          "Could not open the image.",
        ),
    },
    {
      label: "Print",
      show: true,
      onClick: () =>
        run(async (blob) => {
          await printImage(await blob(), name);
          return "Print dialog opened.";
        }, "Printing failed."),
    },
  ];

  return (
    <>
      <button
        popoverTarget="share-menu"
        disabled={disabled || busy}
        aria-label="More copy and share options"
        title="More copy and share options"
        onClick={() =>
          setSupport({
            share: canShareFiles(),
            image: !!navigator.clipboard?.write && !!window.ClipboardItem,
            text: !!navigator.clipboard?.writeText,
          })
        }
        className="flex h-8 items-center rounded-md px-1 hover:bg-foreground/5 disabled:opacity-50"
      >
        <ChevronDown size={14} />
      </button>
      <div
        id="share-menu"
        popover="auto"
        aria-label="Copy and share"
        className="fixed inset-auto top-14 right-2 m-0 w-56 rounded-xl border border-panel-border bg-panel p-1 text-foreground shadow-xl sm:right-4"
      >
        {items
          .filter((item) => item.show)
          .map((item) => (
            <button
              key={item.label}
              onClick={item.onClick}
              className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-foreground/5 focus-visible:bg-foreground/5"
            >
              {item.label}
            </button>
          ))}
        <p className="px-2 pt-1 pb-1.5 text-[11px] text-muted">Everything stays on this device.</p>
      </div>
    </>
  );
}
