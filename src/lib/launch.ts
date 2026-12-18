// Files that reach the editor from the OS: the file handler (launchQueue) and the share target (service worker).

type LaunchParams = { files?: readonly { getFile(): Promise<File> }[] };
type LaunchQueue = { setConsumer(consumer: (params: LaunchParams) => void): void };

const SHARE_CACHE = "stc-share";
const SHARED_FILE = "/shared-file";

async function takeSharedFile(): Promise<File | null> {
  if (!new URLSearchParams(location.search).has("shared")) return null;
  const url = new URL(location.href);
  url.searchParams.delete("shared");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  if (!("caches" in window)) return null;
  const cache = await caches.open(SHARE_CACHE);
  const response = await cache.match(SHARED_FILE);
  if (!response) return null;
  await cache.delete(SHARED_FILE);
  const name = decodeURIComponent(response.headers.get("x-file-name") ?? "shared-image");
  return new File([await response.blob()], name, { type: response.headers.get("content-type") ?? "" });
}

/** Calls `open` with each image the OS hands the app. Browsers without these features never call it. */
export function receiveLaunchedFiles(open: (file: File) => void) {
  let live = true;
  const deliver = (file: File | null | undefined) => {
    if (live && file) open(file);
  };
  takeSharedFile().then(deliver, () => {});
  const queue = (window as Window & { launchQueue?: LaunchQueue }).launchQueue;
  queue?.setConsumer((params) => {
    params.files?.[0]?.getFile().then(deliver, () => {});
  });
  return () => {
    live = false;
  };
}

/** Hands a file to the editor's own media input, the same path a picked or dropped file takes. */
export function importIntoEditor(file: File) {
  const input = document.getElementById("media-file");
  if (!(input instanceof HTMLInputElement)) return;
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}
