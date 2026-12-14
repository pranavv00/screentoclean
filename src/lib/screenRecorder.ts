/**
 * Browser-based screen recorder using getDisplayMedia API.
 * Records screen with cursor tracking for auto-zoom.
 * Completed clips are persisted in IndexedDB where available.
 */

export interface CursorKeyframe {
  time: number; // seconds from recording start
  x: number; // normalized 0-1 position
  y: number; // normalized 0-1 position
}

export interface ScreenRecording {
  id: string;
  blobUrl: string;
  blob: Blob;
  duration: number;
  width: number;
  height: number;
  timestamp: number;
  cursorKeyframes: CursorKeyframe[];
}

// ── IndexedDB persistence ─────────────────────────

const DB_NAME = "screentoclean-recordings";
const DB_VERSION = 1;
const STORE_NAME = "recordings";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveRecordingToIDB(recording: ScreenRecording): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    // Store the blob directly - IndexedDB handles blobs natively
    store.put({
      id: recording.id,
      blob: recording.blob,
      duration: recording.duration,
      width: recording.width,
      height: recording.height,
      timestamp: recording.timestamp,
      cursorKeyframes: recording.cursorKeyframes,
    });
    db.close();
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export async function loadRecordingsFromIDB(): Promise<ScreenRecording[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();
      db.close();
      request.onsuccess = () => {
        const items = request.result;
        const recordings = items.map((item: Omit<ScreenRecording, "blobUrl">) => ({
          ...item,
          blobUrl: URL.createObjectURL(item.blob),
        }));
        resolve(recordings);
      };
      request.onerror = () => reject(request.error);
    });
  } catch {
    return [];
  }
}

export async function deleteRecordingFromIDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    db.close();
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

// ── Screen Recording Engine ───────────────────────

export type AudioSource = "none" | "microphone" | "shared";

export interface RecorderCallbacks {
  audio: AudioSource;
  onStorageError: () => void;
  onStart?: () => void;
  onStop?: (recording: ScreenRecording) => void;
  onError?: (error: string) => void;
  onTick?: (elapsed: number) => void;
}

let pendingCapture: AbortController | null = null;
let activeStream: MediaStream | null = null;
let activeRecorder: MediaRecorder | null = null;

export function isRecordingActive(): boolean {
  return activeRecorder !== null && activeRecorder.state === "recording";
}

export async function startScreenRecording(callbacks: RecorderCallbacks): Promise<void> {
  if (activeStream || pendingCapture) return callbacks.onError?.("A recording is already active.");
  const request = new AbortController();
  pendingCapture = request;
  let tickInterval: ReturnType<typeof setInterval> | undefined;
  const cursorKeyframes: CursorKeyframe[] = [];
  let startTime = 0;
  const cursorTracker = (event: MouseEvent) => {
    const time = (Date.now() - startTime) / 1000;
    if (time - (cursorKeyframes.at(-1)?.time ?? -1) < 1 / 30) return;
    cursorKeyframes.push({
      time,
      x: event.clientX / window.innerWidth,
      y: event.clientY / window.innerHeight,
    });
  };
  function cleanup() {
    document.removeEventListener("mousemove", cursorTracker);
    clearInterval(tickInterval);
    if (pendingCapture === request) pendingCapture = null;
    activeStream?.getTracks().forEach((track) => track.stop());
    activeStream = null;
    activeRecorder = null;
  }
  try {
    // Request screen capture with cursor
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        cursor: "always",
        frameRate: 30,
      } as MediaTrackConstraints,
      audio: callbacks.audio === "shared",
    });

    if (request.signal.aborted) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    activeStream = stream;
    if (callbacks.audio === "microphone") {
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { noiseSuppression: true, echoCancellation: true },
      });
      if (request.signal.aborted) {
        mic.getTracks().forEach((track) => track.stop());
        return;
      }
      for (const track of mic.getAudioTracks()) stream.addTrack(track);
    }
    if (!stream.getVideoTracks().some((track) => track.readyState === "live")) {
      cleanup();
      return callbacks.onError?.("Screen sharing ended before capture started.");
    }
    if (callbacks.audio !== "none" && !stream.getAudioTracks().length) {
      cleanup();
      return callbacks.onError?.(
        "No audio was shared. Choose a tab with audio sharing enabled, or record without sound.",
      );
    }
    pendingCapture = null;
    startTime = Date.now();
    document.addEventListener("mousemove", cursorTracker);

    // Tick timer for UI countdown

    if (callbacks.onTick) {
      tickInterval = setInterval(() => {
        const elapsed = (Date.now() - startTime) / 1000;
        callbacks.onTick!(Math.round(elapsed));
      }, 1000);
    }

    // Setup MediaRecorder
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 8_000_000,
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = async () => {
      const duration = (Date.now() - startTime) / 1000;
      cleanup();
      if (!chunks.length) return callbacks.onError?.("No frames captured. Try recording again.");

      const blob = new Blob(chunks, { type: mimeType });
      const blobUrl = URL.createObjectURL(blob);

      // Get video dimensions
      const tempVideo = document.createElement("video");
      tempVideo.src = blobUrl;

      const readable = await new Promise<boolean>((resolve) => {
        tempVideo.onerror = () => resolve(false);
        tempVideo.onloadedmetadata = () => resolve(true);
        tempVideo.load();
      });

      if (!readable) {
        URL.revokeObjectURL(blobUrl);
        return callbacks.onError?.("The recording could not be opened. Try a different window.");
      }
      const recording: ScreenRecording = {
        id: `rec_${Date.now()}`,
        blobUrl,
        blob,
        duration,
        width: tempVideo.videoWidth,
        height: tempVideo.videoHeight,
        timestamp: Date.now(),
        cursorKeyframes,
      };

      // Persist to IndexedDB
      try {
        await saveRecordingToIDB(recording);
      } catch {
        callbacks.onStorageError();
      }

      callbacks.onStop?.(recording);
    };

    recorder.onerror = () => {
      recorder.onstop = null;
      cleanup();
      callbacks.onError?.("Recording failed");
    };

    // Handle the user clicking "Stop sharing" in the browser UI
    stream.getVideoTracks()[0].addEventListener("ended", () => {
      if (recorder.state === "recording") {
        recorder.stop();
      }
    });

    activeRecorder = recorder;
    recorder.start(100); // Collect data every 100ms
    callbacks.onStart?.();
  } catch (err: unknown) {
    if (request.signal.aborted) return;
    cleanup();
    if (err instanceof Error) {
      if (err.name === "NotAllowedError") {
        callbacks.onError?.("Recording permission denied. Check screen and audio permissions.");
      } else {
        callbacks.onError?.(`Failed to start recording: ${err.message}`);
      }
    } else {
      callbacks.onError?.("Failed to start recording: Unknown error");
    }
  }
}

export function stopScreenRecording(): void {
  if (pendingCapture) {
    pendingCapture.abort();
    pendingCapture = null;
    activeStream?.getTracks().forEach((track) => track.stop());
    activeStream = null;
  }
  if (activeRecorder && activeRecorder.state === "recording") {
    activeRecorder.stop();
  }
}
