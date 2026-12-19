/** Local ways to hand a finished image to another app. Nothing here touches the network. */

export const largeDataUri = 2 * 1024 * 1024;

export function fileName(name: string, extension: string) {
  return (name.trim().replace(/[\\/:*?"<>|]/g, "-") || "Untitled project") + "." + extension;
}

export function dataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export const markdown = (alt: string, uri: string) => `![${alt.replace(/[[\]\\]/g, "\\$&")}](${uri})`;

export const htmlImage = (alt: string, uri: string) => `<img src="${uri}" alt="${escapeHtml(alt)}">`;

/** Web Share with files is the only share path; text-only share would lose the image. */
export function canShareFiles() {
  if (typeof navigator === "undefined" || !navigator.share || !navigator.canShare) return false;
  return navigator.canShare({
    files: [new File([new Uint8Array(1)], "probe.png", { type: "image/png" })],
  });
}

/** Open the blob in a tab; the URL lives for a minute so the user can drag or save it. */
export function openInTab(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const tab = window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return !!tab;
}

/** Print a page that holds only the image, sized to fit the paper. */
export function printImage(blob: Blob, title: string) {
  const url = URL.createObjectURL(blob);
  const frame = document.createElement("iframe");
  frame.title = "Print preview";
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
  frame.srcdoc =
    `<!doctype html><title>${escapeHtml(title)}</title>` +
    "<style>@page{margin:12mm}html,body{margin:0;height:100%}" +
    "body{display:grid;place-items:center}img{max-width:100%;max-height:100vh;object-fit:contain}</style>" +
    `<img src="${url}" alt="">`;
  const cleanup = () => {
    frame.remove();
    URL.revokeObjectURL(url);
  };
  return new Promise<void>((resolve, reject) => {
    frame.onload = async () => {
      const view = frame.contentWindow;
      const img = frame.contentDocument?.querySelector("img");
      try {
        await img?.decode();
        view!.addEventListener("afterprint", () => setTimeout(cleanup, 0));
        setTimeout(cleanup, 600_000);
        view!.print();
        resolve();
      } catch (error) {
        cleanup();
        reject(error);
      }
    };
    document.body.append(frame);
  });
}
