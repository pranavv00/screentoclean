/**
 * Browser-based screen recorder using getDisplayMedia API.
 * Records screen with cursor tracking for auto-zoom.
 * Stores recordings as blob URLs (zero server cost).
 */

export interface CursorKeyframe {
  time: number; // seconds from recording start
  x: number;    // normalized 0-1 position
  y: number;    // normalized 0-1 position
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

// In-memory session storage for recordings
let recordings: ScreenRecording[] = [];

export function getRecordings(): ScreenRecording[] {
  return recordings;
}

export function deleteRecording(id: string) {
  const idx = recordings.findIndex(r => r.id === id);
  if (idx !== -1) {
    URL.revokeObjectURL(recordings[idx].blobUrl);
    recordings.splice(idx, 1);
  }
}

// ── IndexedDB persistence ─────────────────────────

const DB_NAME = 'screentoclean-recordings';
const DB_VERSION = 1;
const STORE_NAME = 'recordings';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveRecordingToIDB(recording: ScreenRecording): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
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
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadRecordingsFromIDB(): Promise<ScreenRecording[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();
      request.onsuccess = () => {
        const items = request.result;
        recordings = items.map((item: Omit<ScreenRecording, 'blobUrl'>) => ({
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
  deleteRecording(id);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ── Screen Recording Engine ───────────────────────

export interface RecorderCallbacks {
  onStart?: () => void;
  onStop?: (recording: ScreenRecording) => void;
  onError?: (error: string) => void;
  onTick?: (elapsed: number) => void;
}

let activeStream: MediaStream | null = null;
let activeRecorder: MediaRecorder | null = null;

export function isRecordingActive(): boolean {
  return activeRecorder !== null && activeRecorder.state === 'recording';
}

export async function startScreenRecording(callbacks: RecorderCallbacks): Promise<void> {
  try {
    // Request screen capture with cursor
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        cursor: 'always',
        frameRate: 30,
      } as MediaTrackConstraints,
      audio: false,
    });

    activeStream = stream;
    const cursorKeyframes: CursorKeyframe[] = [];
    const startTime = Date.now();

    // Track cursor position (works when user interacts with the page)
    const cursorTracker = (e: MouseEvent) => {
      const elapsed = (Date.now() - startTime) / 1000;
      cursorKeyframes.push({
        time: elapsed,
        x: e.clientX / window.innerWidth,
        y: e.clientY / window.innerHeight,
      });
    };
    document.addEventListener('mousemove', cursorTracker);

    // Tick timer for UI countdown
    let tickInterval: ReturnType<typeof setInterval> | null = null;
    if (callbacks.onTick) {
      tickInterval = setInterval(() => {
        const elapsed = (Date.now() - startTime) / 1000;
        callbacks.onTick!(Math.round(elapsed));
      }, 1000);
    }

    // Setup MediaRecorder
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 8_000_000,
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = async () => {
      // Cleanup
      document.removeEventListener('mousemove', cursorTracker);
      if (tickInterval) clearInterval(tickInterval);
      stream.getTracks().forEach(t => t.stop());
      activeStream = null;
      activeRecorder = null;

      const blob = new Blob(chunks, { type: mimeType });
      const blobUrl = URL.createObjectURL(blob);

      // Get video dimensions
      const tempVideo = document.createElement('video');
      tempVideo.src = blobUrl;
      
      await new Promise<void>((resolve) => {
        tempVideo.onloadedmetadata = () => resolve();
        tempVideo.load();
      });

      const recording: ScreenRecording = {
        id: `rec_${Date.now()}`,
        blobUrl,
        blob,
        duration: tempVideo.duration,
        width: tempVideo.videoWidth,
        height: tempVideo.videoHeight,
        timestamp: Date.now(),
        cursorKeyframes,
      };

      recordings.push(recording);

      // Persist to IndexedDB
      try {
        await saveRecordingToIDB(recording);
      } catch (e) {
        console.warn('Failed to persist recording to IndexedDB:', e);
      }

      callbacks.onStop?.(recording);
    };

    recorder.onerror = () => {
      document.removeEventListener('mousemove', cursorTracker);
      if (tickInterval) clearInterval(tickInterval);
      callbacks.onError?.('Recording failed');
    };

    // Handle the user clicking "Stop sharing" in the browser UI
    stream.getVideoTracks()[0].addEventListener('ended', () => {
      if (recorder.state === 'recording') {
        recorder.stop();
      }
    });

    activeRecorder = recorder;
    recorder.start(100); // Collect data every 100ms
    callbacks.onStart?.();

  } catch (err: unknown) {
    if (err instanceof Error) {
      if (err.name === 'NotAllowedError') {
        callbacks.onError?.('Screen recording permission denied.');
      } else {
        callbacks.onError?.(`Failed to start recording: ${err.message}`);
      }
    } else {
      callbacks.onError?.('Failed to start recording: Unknown error');
    }
  }
}

export function stopScreenRecording(): void {
  if (activeRecorder && activeRecorder.state === 'recording') {
    activeRecorder.stop();
  }
}
