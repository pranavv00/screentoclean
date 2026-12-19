import type { Box } from "./markup";

/**
 * `extend` says how far a mask must reach past the shortest text that trips `test`, because that shortest text
 * can stop short of the secret: "line" covers to the end of the line (a labelled value of unknown length),
 * "digits" also covers neighbouring number groups (a longer phone or card number).
 */
export type Detector = {
  id: string;
  label: string;
  test: (text: string) => boolean;
  extend?: "line" | "digits";
};

function luhn(digits: string) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = +digits[digits.length - 1 - i];
    if (i % 2) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
    sum += n;
  }
  return sum % 10 === 0;
}

function ibanValid(raw: string) {
  const iban = raw.replace(/\s/g, "").toUpperCase();
  if (iban.length < 15 || iban.length > 34) return false;
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rest = 0;
  for (const ch of moved) {
    const n = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const d of n) rest = (rest * 10 + +d) % 97;
  }
  return rest === 1;
}

function entropy(text: string) {
  const counts = new Map<string, number>();
  for (const ch of text) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let bits = 0;
  for (const n of counts.values())
    bits -= (n / text.length) * Math.log2(n / text.length);
  return bits;
}

function ipv6(candidate: string) {
  const halves = candidate.split("::");
  if (halves.length > 2) return false;
  const groups = halves.flatMap((half) => (half ? half.split(":") : []));
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return false;
  return halves.length === 2
    ? groups.length >= 2 && groups.length < 8
    : groups.length === 8;
}

const some =
  (pattern: RegExp, valid: (match: string) => boolean) => (text: string) =>
    Array.from(text.matchAll(pattern), (m) => m[0]).some(valid);

/** Each `test` answers "does this text contain the secret", so a line can be shrunk to the words that hold it. */
/** OCR splits a PEM armor's dashes into separate tokens or reads them as other dashes, so only the words are required. */
const pemBegin = /\bBEGIN\s+(?:[A-Z0-9]+\s+)*PRIVATE\s+KEY\b/i;
const pemEnd = /\bEND\s+(?:[A-Z0-9]+\s+)*PRIVATE\s+KEY\b/i;

export const detectors = [
  {
    id: "email",
    label: "Email",
    test: (t: string) =>
      /[\w.%+-]+\s*@\s*[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i.test(t),
  },
  {
    id: "phone",
    extend: "digits",
    label: "Phone",
    test: (t: string) =>
      /(?<![\w.])(?:\+\d{1,3}[\s.-]?\(?\d{1,4}\)?(?:[\s.-]?\d{2,4}){2,4}|\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4})(?![\w.])/.test(
        t,
      ),
  },
  {
    id: "url-secret",
    label: "URL with credentials",
    test: (t: string) =>
      /\b[a-z][\w+.-]*:\/\/[^\s/:@]+:[^\s/@]+@/i.test(t) ||
      /[?&](?:token|access_token|auth|api_?key|key|secret|sig|signature|password|session|code)=[^&\s]{4,}/i.test(
        t,
      ),
  },
  {
    id: "ip",
    label: "IP address",
    test: (t: string) =>
      /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/.test(
        t,
      ) || some(/(?<![\w:])[0-9a-f:]{3,39}(?![\w:])/gi, ipv6)(t),
  },
  {
    id: "card",
    extend: "digits",
    label: "Card number",
    test: some(/(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g, (m) =>
      luhn(m.replace(/\D/g, "")),
    ),
  },
  {
    id: "iban",
    label: "IBAN",
    test: some(
      /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,3})?\b/g,
      ibanValid,
    ),
  },
  {
    id: "token",
    label: "API key or token",
    test: (t: string) =>
      /(?:\b(?:sk|pk|rk)[-_](?:live_|test_|proj-)?[\w-]{16,}|\bgh[pousr]_\w{20,}|\bgithub_pat_\w{20,}|\bxox[abprs]-[\w-]{10,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{35}|\bglpat-[\w-]{20,}|\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,})/.test(
        t,
      ) ||
      // Long random strings: Shannon entropy above 4.2 bits/char rules out hex hashes and UUIDs (max 4).
      some(
        /[\w+/=-]{32,}/g,
        (m) => /\d/.test(m) && /[a-z]/i.test(m) && entropy(m) > 4.2,
      )(t),
  },
  {
    id: "private-key",
    extend: "line",
    label: "Private key",
    test: (t: string) => pemBegin.test(t),
  },
  {
    id: "secret-label",
    extend: "line",
    label: "Labelled secret",
    test: (t: string) =>
      /\b(?:passw(?:or)?d|secret|api[ _-]?key|access[ _-]?token)\b\s*[:=]\s*\S{4,}|\bbearer\s+[\w.~+/-]{8,}/i.test(
        t,
      ) ||
      /\b[A-Z][A-Z0-9]*_[A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD)\s*=\s*\S+/.test(
        t,
      ),
  },
  {
    id: "dob",
    extend: "line",
    label: "Date of birth",
    test: (t: string) =>
      /\b(?:DOB|D\.O\.B\.?|date of birth|birth ?date|born)\b\s*[:\s]\s*\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}/i.test(
        t,
      ),
  },
  {
    id: "address",
    extend: "line",
    label: "Street address",
    test: (t: string) =>
      /\b\d{1,5}\s+(?:[A-Z][a-z]+\s+){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Place|Pl|Way)\b/.test(
        t,
      ),
  },
] as const satisfies readonly Detector[];

export type DetectorId = (typeof detectors)[number]["id"];
export type Finding = Box & { detector: DetectorId; checked: boolean };
export type OcrWord = {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
};
export type OcrLine = OcrWord & { words: OcrWord[] };

/** Every run of words holding a match, widened as the detector's `extend` requires, so no part of a secret is left unmasked. */
function matches(
  words: OcrWord[],
  { test, extend }: Pick<Detector, "test" | "extend">,
): OcrWord[][] {
  const join = (from: number, to: number) =>
    words
      .slice(from, to)
      .map((w) => w.text)
      .join(" ");
  if (!words.length || !test(join(0, words.length))) return [];
  let from = 0,
    to = words.length;
  while (to - from > 1 && test(join(from + 1, to))) from++;
  while (to - from > 1 && test(join(from, to - 1))) to--;
  if (extend === "line") to = words.length;
  if (extend === "digits") {
    const numeric = (word: OcrWord) => /^[\d().+-]+$/.test(word.text);
    while (from > 0 && numeric(words[from - 1])) from--;
    while (to < words.length && numeric(words[to])) to++;
  }
  return [
    ...matches(words.slice(0, from), { test, extend }),
    words.slice(from, to),
    ...matches(words.slice(to), { test, extend }),
  ];
}

function padded(boxes: OcrWord["bbox"][], width: number, height: number): Box {
  const x0 = Math.min(...boxes.map((b) => b.x0)),
    y0 = Math.min(...boxes.map((b) => b.y0)),
    x1 = Math.max(...boxes.map((b) => b.x1)),
    y1 = Math.max(...boxes.map((b) => b.y1));
  const margin = Math.ceil((y1 - y0) * 0.25);
  const x = Math.max(0, x0 - margin),
    y = Math.max(0, y0 - margin);
  return {
    x,
    y,
    w: Math.min(width, x1 + margin) - x,
    h: Math.min(height, y1 + margin) - y,
  };
}

/** Masks only the words that hold each match when OCR gave word boxes, and the whole line otherwise. */
export function findSensitive(
  lines: OcrLine[],
  width: number,
  height: number,
): Finding[] {
  const results: Finding[] = [];
  // A private key spans lines: everything from its BEGIN line to its END line is the secret, not only the header.
  let insideKey = false;
  for (const line of lines) {
    const begins = pemBegin.test(line.text);
    if (insideKey && !begins)
      results.push({
        ...padded([line.bbox], width, height),
        detector: "private-key",
        checked: true,
      });
    if (pemEnd.test(line.text)) insideKey = false;
    else if (begins) insideKey = true;
    for (const detector of detectors) {
      const { id, test } = detector;
      if (!test(line.text)) continue;
      const words = line.words.filter((w) => w.text.trim());
      const spans = matches(words, detector);
      const boxes = spans.length
        ? spans.map((span) => span.map((w) => w.bbox))
        : [[line.bbox]];
      for (const box of boxes)
        results.push({
          ...padded(box, width, height),
          detector: id,
          checked: true,
        });
    }
  }
  return results;
}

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
    const lines = (data.blocks ?? []).flatMap((block) =>
      block.paragraphs.flatMap((p) => p.lines),
    );
    return findSensitive(lines, canvas.width, canvas.height);
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
