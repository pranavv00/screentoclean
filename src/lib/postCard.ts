export type PostStats = { replies: number; reposts: number; likes: number };

export const postThemes = {
  light: { name: "Light", background: "#ffffff", foreground: "#14171c", muted: "#5f6b7a", border: "#e3e7ec", accent: "#1d63d6" },
  dim: { name: "Dim", background: "#1c2433", foreground: "#eef1f6", muted: "#93a0b4", border: "#33405a", accent: "#6cb2ff" },
  dark: { name: "Dark", background: "#0c0d10", foreground: "#f2f3f5", muted: "#8b919c", border: "#2a2d34", accent: "#5aa9ff" },
} as const;
export type PostTheme = keyof typeof postThemes;

export const postWidths = { 420: "Narrow", 540: "Medium", 680: "Wide" } as const;

export type PostCardOptions = {
  name: string;
  handle: string;
  body: string;
  date: string;
  /** Data URL of a local image the user picked. */
  avatar: string | null;
  verified: boolean;
  theme: PostTheme;
  stats: PostStats | null;
  width: number;
};

export const MAX_BODY = 1000;
const SCALE = 2;
const PAD = 28;
const AVATAR = 52;
const BODY_SIZE = 19;
const BODY_LINE = 28;
const FONT = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";

type Piece = { text: string; accent: boolean };
type Line = Piece[];

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const graphemes = (text: string) => (segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : Array.from(text));
const ACCENT = /^(?:(?:https?:\/\/|www\.)\S+?(?=[.,!?;:)\]'"]*$)|[@#][\p{L}\p{N}_]+)/u;

/** Splits one whitespace-free word into its highlighted mention, hashtag or URL and the plain rest. */
function pieces(word: string): Piece[] {
  const lead = /^[("'[]*/.exec(word)![0];
  const match = ACCENT.exec(word.slice(lead.length));
  if (!match) return [{ text: word, accent: false }];
  const rest = word.slice(lead.length + match[0].length);
  return [
    ...(lead ? [{ text: lead, accent: false }] : []),
    { text: match[0], accent: true },
    ...(rest ? [{ text: rest, accent: false }] : []),
  ];
}

/** Word wrap in one pass: each word and space is measured once, so cost grows linearly with the text. */
export function wrapBody(measure: (text: string) => number, body: string, width: number): Line[] {
  const lines: Line[] = [];
  const space = measure(" ");
  for (const paragraph of body.split("\n")) {
    let line: Line = [];
    let used = 0;
    const push = () => {
      lines.push(line);
      line = [];
      used = 0;
    };
    for (const word of paragraph.split(/[ \t]+/)) {
      if (!word) continue;
      const parts = pieces(word);
      const size = parts.reduce((sum, part) => sum + measure(part.text), 0);
      if (line.length && used + space + size > width) push();
      if (size > width) {
        // A single word longer than the line breaks between graphemes, so emoji stay whole.
        for (const part of parts) {
          for (const char of graphemes(part.text)) {
            const w = measure(char);
            if (used + w > width && line.length) push();
            line.push({ text: char, accent: part.accent });
            used += w;
          }
        }
        continue;
      }
      if (line.length) {
        line.push({ text: " ", accent: false });
        used += space;
      }
      line.push(...parts);
      used += size;
    }
    push();
  }
  return lines;
}

export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((word) => graphemes(word)[0]);
  return (letters.join("") || "?").toUpperCase();
}

export function compact(value: number) {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(Math.max(0, Math.floor(value || 0)));
}

function fit(context: CanvasRenderingContext2D, text: string, max: number) {
  if (context.measureText(text).width <= max) return text;
  const chars = graphemes(text);
  while (chars.length && context.measureText(chars.join("") + "…").width > max) chars.pop();
  return chars.join("") + "…";
}

function glyph(context: CanvasRenderingContext2D, kind: keyof PostStats, x: number, y: number) {
  context.beginPath();
  if (kind === "replies") {
    context.roundRect(x, y - 7, 18, 13, 5);
    context.moveTo(x + 5, y + 6);
    context.lineTo(x + 3, y + 10);
    context.lineTo(x + 9, y + 6);
  } else if (kind === "reposts") {
    context.moveTo(x + 2, y + 1);
    context.lineTo(x + 2, y - 5);
    context.lineTo(x + 15, y - 5);
    context.moveTo(x + 12, y - 8);
    context.lineTo(x + 15, y - 5);
    context.lineTo(x + 12, y - 2);
    context.moveTo(x + 16, y - 1);
    context.lineTo(x + 16, y + 5);
    context.lineTo(x + 3, y + 5);
    context.moveTo(x + 6, y + 2);
    context.lineTo(x + 3, y + 5);
    context.lineTo(x + 6, y + 8);
  } else {
    context.moveTo(x + 9, y + 8);
    context.bezierCurveTo(x - 4, y, x + 2, y - 11, x + 9, y - 4);
    context.bezierCurveTo(x + 16, y - 11, x + 22, y, x + 9, y + 8);
  }
  context.stroke();
}

/** Draws the card on a 2× canvas. `notice` explains any capping. */
export function renderPostCanvas(options: PostCardOptions, avatar: CanvasImageSource | null) {
  const theme = postThemes[options.theme];
  const width = Math.round(Math.min(800, Math.max(360, options.width || 540)));
  const notices: string[] = [];
  let body = options.body.replace(/\r\n?/g, "\n");
  const chars = graphemes(body);
  if (chars.length > MAX_BODY) {
    notices.push(`Post text is capped at ${MAX_BODY} characters.`);
    body = chars.slice(0, MAX_BODY).join("") + "…";
  }
  body = body.replace(/\n{3,}/g, "\n\n").trim();

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  context.font = `${BODY_SIZE}px ${FONT}`;
  const lines = body ? wrapBody((text) => context.measureText(text).width, body, width - PAD * 2) : [];

  const bodyTop = PAD + AVATAR + 18;
  let y = bodyTop + lines.length * BODY_LINE;
  const date = options.date.trim();
  const dateTop = y + 14;
  if (date) y = dateTop + 20;
  const statsTop = y + 16;
  if (options.stats) y = statsTop + 1 + 18 + 26;
  const height = Math.round(y + PAD);

  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  context.scale(SCALE, SCALE);
  context.beginPath();
  context.roundRect(0, 0, width, height, 18);
  context.fillStyle = theme.background;
  context.fill();
  context.textBaseline = "middle";

  const cx = PAD + AVATAR / 2;
  const cy = PAD + AVATAR / 2;
  context.save();
  context.beginPath();
  context.arc(cx, cy, AVATAR / 2, 0, Math.PI * 2);
  context.clip();
  if (avatar) {
    const w = (avatar as HTMLImageElement).naturalWidth || (avatar as HTMLCanvasElement).width;
    const h = (avatar as HTMLImageElement).naturalHeight || (avatar as HTMLCanvasElement).height;
    const side = Math.min(w, h);
    context.drawImage(avatar, (w - side) / 2, (h - side) / 2, side, side, PAD, PAD, AVATAR, AVATAR);
  } else {
    context.fillStyle = theme.border;
    context.fillRect(PAD, PAD, AVATAR, AVATAR);
    context.fillStyle = theme.foreground;
    context.font = `600 20px ${FONT}`;
    context.textAlign = "center";
    context.fillText(initials(options.name), cx, cy + 1);
    context.textAlign = "left";
  }
  context.restore();

  const textX = PAD + AVATAR + 14;
  const textMax = width - textX - PAD;
  context.font = `700 17px ${FONT}`;
  context.fillStyle = theme.foreground;
  const name = fit(context, options.name.trim() || "Anonymous", textMax - (options.verified ? 26 : 0));
  context.fillText(name, textX, PAD + 15);
  if (options.verified) {
    const bx = textX + context.measureText(name).width + 13;
    const by = PAD + 15;
    context.beginPath();
    context.arc(bx, by, 9, 0, Math.PI * 2);
    context.fillStyle = theme.accent;
    context.fill();
    context.beginPath();
    context.moveTo(bx - 4, by);
    context.lineTo(bx - 1, by + 3.5);
    context.lineTo(bx + 4.5, by - 3.5);
    context.strokeStyle = theme.background;
    context.lineWidth = 2;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.stroke();
  }
  const handle = options.handle.trim().replace(/^@*/, "");
  if (handle) {
    context.font = `15px ${FONT}`;
    context.fillStyle = theme.muted;
    context.fillText(fit(context, "@" + handle, textMax), textX, PAD + 38);
  }

  context.font = `${BODY_SIZE}px ${FONT}`;
  lines.forEach((line, row) => {
    let x = PAD;
    const ly = bodyTop + row * BODY_LINE + BODY_LINE / 2;
    for (const piece of line) {
      context.fillStyle = piece.accent ? theme.accent : theme.foreground;
      context.fillText(piece.text, x, ly);
      x += context.measureText(piece.text).width;
    }
  });

  if (date) {
    context.font = `14px ${FONT}`;
    context.fillStyle = theme.muted;
    context.fillText(fit(context, date, width - PAD * 2), PAD, dateTop + 10);
  }

  if (options.stats) {
    context.fillStyle = theme.border;
    context.fillRect(PAD, statsTop, width - PAD * 2, 1);
    context.strokeStyle = theme.muted;
    context.lineWidth = 1.6;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.font = `600 14px ${FONT}`;
    const column = (width - PAD * 2) / 3;
    (["replies", "reposts", "likes"] as const).forEach((kind, i) => {
      const x = PAD + i * column;
      const sy = statsTop + 1 + 18 + 13;
      glyph(context, kind, x, sy);
      context.fillStyle = theme.muted;
      context.fillText(compact(options.stats![kind]), x + 28, sy);
    });
  }
  return { canvas, width, height, notice: notices.join(" ") };
}

function loadAvatar(src: string | null) {
  if (!src) return Promise.resolve(null);
  const image = new Image();
  image.src = src;
  return image.decode().then(
    () => image,
    () => null,
  );
}

export async function renderPostImage(options: PostCardOptions) {
  const avatar = await loadAvatar(options.avatar);
  const { canvas, width, height, notice } = renderPostCanvas(options, avatar);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("Rendering failed"))), "image/png"),
  );
  const unreadable = options.avatar && !avatar ? "Could not read the avatar image, so initials are shown." : "";
  return { blob, width, height, notice: [notice, unreadable].filter(Boolean).join(" ") };
}
