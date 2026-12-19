import { useEditorStore } from "@/store/useEditorStore";

export function snapshot({
  padding,
  shadow,
  rounded,
  backgroundType,
  backgroundValue,
  browserFrame,
  aspectRatio,
  deviceMockup,
  animationStyle,
  clip,
  markup,
  activePresetId,
  watermark,
  border,
  shadowStyle,
  transform,
  tilt,
  logo,
  backgroundBlur,
  frameTitle,
  headline,
  deviceBezel,
}: ReturnType<typeof useEditorStore.getState>) {
  return {
    padding,
    shadow,
    rounded,
    backgroundType,
    backgroundValue,
    browserFrame,
    aspectRatio,
    deviceMockup,
    animationStyle,
    clip,
    markup,
    activePresetId,
    watermark,
    border,
    shadowStyle,
    transform,
    tilt,
    logo,
    backgroundBlur,
    frameTitle,
    headline,
    deviceBezel,
  };
}

export type Project = {
  version: 1;
  id: string;
  name: string;
  modified: number;

  style: ReturnType<typeof snapshot>;
};

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("screentoclean-projects", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("images", { keyPath: "id" });
      request.result.createObjectStore("sources");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function projects() {
  const db = await open();
  try {
    return await new Promise<Project[]>((resolve, reject) => {
      const request = db.transaction("images").objectStore("images").getAll();
      request.onsuccess = () =>
        resolve(
          (request.result as Project[])
            .filter((p) => p.version === 1)
            .sort((a, b) => b.modified - a.modified),
        );
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

type Source = { type: string; bytes: ArrayBuffer };

export async function readSource(id: string) {
  const db = await open();
  try {
    return await new Promise<Source>((resolve, reject) => {
      const request = db.transaction("sources").objectStore("sources").get(id);
      request.onsuccess = () =>
        request.result ? resolve(request.result) : reject(new Error("Missing image"));
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function writeProject(change: Project | { deleteId: string }, source?: Source) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["images", "sources"], "readwrite");
      const store = tx.objectStore("images");
      const originals = tx.objectStore("sources");
      if ("deleteId" in change) {
        store.delete(change.deleteId);
        originals.delete(change.deleteId);
      } else if (source) {
        originals.add(source, change.id);
        store.add(change);
      } else {
        const exists = store.getKey(change.id);
        exists.onsuccess = () => {
          if (exists.result === undefined) tx.abort();
          else store.put(change);
        };
      }
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
