import type { Box } from "./markup";

export type Finding = Box & { kind: string; checked: boolean };

const patterns: [string, RegExp][] = [
  ["Email", /[\w.+-]+\s*@\s*[\w.-]+\.[a-z]{2,}/i],
  ["IP address", /\b(?:\d{1,3}\.){3}\d{1,3}\b/],
  ["Token", /(?:eyJ[\w-]+\.[\w-]+\.[\w-]+|(?:sk[-_]|gh[pousr]_|AKIA|xox[baprs]-)[\w-]{8,})/i],
  [
    "Potential secret",
    /(?:passw(?:or)?d|secret|bearer|api[ _-]?key|access[ _-]?token|\b[A-Z][A-Z0-9_]+\s*=)/i,
  ],
  ["URL", /https?:\/\//i],
  ["Card number", /(?:\d[ -]?){13,19}/],
  ["Phone", /\+?\d[\d ().-]{7,}\d/],
];

export async function scan(source: HTMLImageElement, signal: AbortSignal) {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  signal.throwIfAborted();
  const base = location.origin + "/ocr";
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: base + "/worker.min.js",
    corePath: base + "/core.wasm.js",
    langPath: base,
    workerBlobURL: false,
    cacheMethod: "none",
    errorHandler: () => {},
  });
  const stop = () => {
    void worker.terminate();
  };
  signal.addEventListener("abort", stop, { once: true });
  try {
    signal.throwIfAborted();
    const canvas = document.createElement("canvas");
    canvas.width = source.naturalWidth;
    canvas.height = source.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image unavailable");
    ctx.drawImage(source, 0, 0);
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const { data } = await worker.recognize(canvas, {}, { blocks: true });
    const results: Finding[] = [];
    for (const block of data.blocks ?? [])
      for (const paragraph of block.paragraphs) {
        for (const { bbox, text } of paragraph.lines) {
          const match = patterns.find(([, pattern]) => pattern.test(text));
          if (!match) continue;
          const margin = Math.ceil((bbox.y1 - bbox.y0) * 0.25);
          const x = Math.max(0, bbox.x0 - margin);
          const y = Math.max(0, bbox.y0 - margin);
          results.push({
            x,
            y,
            w: Math.min(canvas.width, bbox.x1 + margin) - x,
            h: Math.min(canvas.height, bbox.y1 + margin) - y,
            kind: match[0],
            checked: true,
          });
        }
      }
    return results;
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
