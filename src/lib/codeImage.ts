export type TokenType = "plain" | "comment" | "string" | "number" | "keyword" | "function" | "punctuation" | "tag" | "property";
export type Token = { text: string; type: TokenType };

export const languages = {
  javascript: "JavaScript / TypeScript",
  python: "Python",
  json: "JSON",
  html: "HTML",
  css: "CSS",
  bash: "Bash",
  go: "Go",
  rust: "Rust",
  text: "Text (wrapped)",
} as const;
export type Language = keyof typeof languages;

export type CodeTheme = {
  name: string;
  background: string;
  bar: string;
  foreground: string;
  muted: string;
  colors: Record<Exclude<TokenType, "plain">, string>;
};

export const codeThemes = {
  midnight: {
    name: "Midnight",
    background: "#0f1424",
    bar: "#171d33",
    foreground: "#d8deef",
    muted: "#4c5677",
    colors: { comment: "#6b7699", string: "#9ee6a8", number: "#f7b569", keyword: "#c99bff", function: "#6fc3ff", punctuation: "#8d97b8", tag: "#ff8fa3", property: "#7fe3e0" },
  },
  dracula: {
    name: "Vampire",
    background: "#282a36",
    bar: "#21222c",
    foreground: "#f8f8f2",
    muted: "#5d6380",
    colors: { comment: "#7482b4", string: "#f1fa8c", number: "#bd93f9", keyword: "#ff79c6", function: "#50fa7b", punctuation: "#c3c7da", tag: "#ff79c6", property: "#8be9fd" },
  },
  nord: {
    name: "Polar",
    background: "#2e3440",
    bar: "#3b4252",
    foreground: "#e5e9f0",
    muted: "#616e88",
    colors: { comment: "#7b88a1", string: "#a3be8c", number: "#b48ead", keyword: "#81a1c1", function: "#88c0d0", punctuation: "#a5b1c7", tag: "#81a1c1", property: "#8fbcbb" },
  },
  github: {
    name: "Paper Light",
    background: "#ffffff",
    bar: "#f3f4f6",
    foreground: "#1f2328",
    muted: "#a0a7b1",
    colors: { comment: "#6e7781", string: "#0a3069", number: "#0550ae", keyword: "#cf222e", function: "#8250df", punctuation: "#57606a", tag: "#116329", property: "#953800" },
  },
  solarized: {
    name: "Sunlit",
    background: "#fdf6e3",
    bar: "#eee8d5",
    foreground: "#586e75",
    muted: "#b3ad98",
    colors: { comment: "#93a1a1", string: "#2aa198", number: "#d33682", keyword: "#859900", function: "#268bd2", punctuation: "#657b83", tag: "#b58900", property: "#cb4b16" },
  },
  monokai: {
    name: "Ember",
    background: "#272822",
    bar: "#1e1f1a",
    foreground: "#f8f8f2",
    muted: "#6a6a5c",
    colors: { comment: "#8a8670", string: "#e6db74", number: "#ae81ff", keyword: "#f92672", function: "#a6e22e", punctuation: "#cfcfc2", tag: "#f92672", property: "#66d9ef" },
  },
} satisfies Record<string, CodeTheme>;
export type ThemeId = keyof typeof codeThemes;

type Rule = [RegExp, TokenType | ((match: string, rest: string) => TokenType)];

const words = (list: string) => new Set(list.split(" "));
const keywords: Partial<Record<Language, Set<string>>> = {
  javascript: words(
    "const let var function return if else for while do switch case break continue new class extends import export from default async await try catch finally throw typeof instanceof in of this super null undefined true false void yield interface type enum implements as readonly public private protected static",
  ),
  python: words(
    "def return if elif else for while in not and or is import from as class try except finally raise with lambda yield pass break continue None True False global nonlocal async await assert del",
  ),
  json: words("true false null"),
  bash: words("if then else elif fi for while do done case esac function return in export local echo exit cd set unset source"),
  go: words(
    "package import func return if else for range switch case default break continue go defer chan map struct interface type var const select fallthrough goto nil true false",
  ),
  rust: words(
    "fn let mut const static return if else match for while loop in impl trait struct enum mod use pub crate self Self super where as ref move async await dyn unsafe true false Some None Ok Err",
  ),
  css: words("important"),
};

const ident = /[A-Za-z_$][\w$]*/y;
const number = /(?:0x[\da-fA-F]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)n?\b/y;
const punctuation = /[{}()[\];,.<>=+\-*/%!&|^~?:@#]+/y;
const dq = /"(?:\\.|[^"\\\n])*"?/y;
const sq = /'(?:\\.|[^'\\\n])*'?/y;
const block = /\/\*[\s\S]*?(?:\*\/|$)/y;
const slash = /\/\/.*/y;
const hash = /#.*/y;

function identifier(language: Language): Rule {
  const set = keywords[language];
  return [
    ident,
    (match, rest) =>
      set?.has(match) ? "keyword" : /^\s*(?:\(|!\()/.test(rest) || (language === "rust" && rest.startsWith("!")) ? "function" : "plain",
  ];
}

function rules(language: Language): Rule[] {
  const c: Rule[] = [[slash, "comment"], [block, "comment"]];
  switch (language) {
    case "javascript":
      return [...c, [dq, "string"], [sq, "string"], [/`(?:\\[\s\S]|[^`\\])*`?/y, "string"], [number, "number"], identifier(language), [punctuation, "punctuation"]];
    case "python":
      return [[hash, "comment"], [/[rbf]?("""|''')[\s\S]*?(?:\1|$)/y, "string"], [/[rbf]?"(?:\\.|[^"\\\n])*"?/y, "string"], [/[rbf]?'(?:\\.|[^'\\\n])*'?/y, "string"], [number, "number"], [/@\w+/y, "function"], identifier(language), [punctuation, "punctuation"]];
    case "json":
      return [[dq, (_, rest) => (/^\s*:/.test(rest) ? "property" : "string")], [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y, "number"], identifier(language), [punctuation, "punctuation"]];
    case "html":
      return [[/<!--[\s\S]*?(?:-->|$)/y, "comment"], [/<\/?[\w-]+|\/?>/y, "tag"], [/[\w:-]+(?==)/y, "property"], [dq, "string"], [sq, "string"], [/[=]/y, "punctuation"]];
    case "css":
      return [[block, "comment"], [dq, "string"], [sq, "string"], [/#[\da-fA-F]{3,8}\b/y, "number"], [/-?\d*\.?\d+(?:px|r?em|%|vh|vw|s|ms|deg|fr)?/y, "number"], [/@[\w-]+/y, "keyword"], [/--?[\w-]+(?=\s*:)|[\w-]+(?=\s*:[^:]*[;}]?$)/my, "property"], [/[\w-]+(?=\()/y, "function"], [/[\w-]+/y, "plain"], [/!important/y, "keyword"], [/[{}();:,.>+~*[\]=]+/y, "punctuation"]];
    case "bash":
      return [[hash, "comment"], [dq, "string"], [sq, "string"], [/\$\{?[\w@#?]+\}?/y, "property"], [number, "number"], [/--?[\w-]+/y, "property"], identifier(language), [/[|&;<>()$`\\=]+/y, "punctuation"]];
    case "go":
      return [...c, [dq, "string"], [/`[^`]*`?/y, "string"], [sq, "string"], [number, "number"], identifier(language), [punctuation, "punctuation"]];
    case "rust":
      return [...c, [/r#*"[\s\S]*?"#*/y, "string"], [dq, "string"], [/'(?:\\.|[^'\\\n])'/y, "string"], [/'\w+/y, "keyword"], [number, "number"], identifier(language), [punctuation, "punctuation"]];
    case "text":
      return [];
  }
}

/** Splits source into highlighted tokens. Concatenating the token texts gives back the source exactly. */
export function tokenize(code: string, language: Language): Token[] {
  const list = rules(language);
  const tokens: Token[] = [];
  const push = (text: string, type: TokenType) => {
    const last = tokens[tokens.length - 1];
    if (last && last.type === type) last.text += text;
    else tokens.push({ text, type });
  };
  let index = 0;
  outer: while (index < code.length) {
    for (const [pattern, kind] of list) {
      pattern.lastIndex = index;
      const match = pattern.exec(code);
      if (match && match[0].length) {
        const text = match[0];
        index += text.length;
        push(text, typeof kind === "string" ? kind : kind(text, code.slice(index, index + 64)));
        continue outer;
      }
    }
    push(code[index], "plain");
    index++;
  }
  return tokens;
}

export type CodeImageOptions = {
  code: string;
  language: Language;
  theme: ThemeId;
  fontSize: number;
  lineNumbers: boolean;
  title: string;
};

export const MAX_LINES = 300;
export const MAX_COLUMNS = 160;
const SCALE = 2;
const MAX_CANVAS = 16384;
const MIN_WIDTH = 420;
const PAD = 36;
const BAR = 44;
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

function splitLines(tokens: Token[]) {
  const lines: Token[][] = [[]];
  for (const token of tokens) {
    token.text.replace(/\t/g, "  ").split("\n").forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ text: part, type: token.type });
    });
  }
  return lines;
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: Token[][] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/(?<=\s)/)) {
      if (line && context.measureText(line + word).width > width) {
        lines.push([{ text: line.trimEnd(), type: "plain" }]);
        line = "";
      }
      line += word;
      while (context.measureText(line).width > width && line.length > 1) {
        // One pass over character widths; re-measuring every prefix was quadratic on long unbroken text.
        let cut = 0;
        for (let used = 0; cut < line.length - 1; cut++) {
          used += context.measureText(line[cut]).width;
          if (used > width) break;
        }
        cut = Math.max(1, cut);
        lines.push([{ text: line.slice(0, cut), type: "plain" }]);
        line = line.slice(cut);
      }
    }
    lines.push(line ? [{ text: line.trimEnd(), type: "plain" }] : []);
  }
  return lines;
}

function clip(line: Token[]) {
  if (line.reduce((sum, token) => sum + token.text.length, 0) <= MAX_COLUMNS) return { line, clipped: false };
  // Keep MAX_COLUMNS - 1 characters so the ellipsis fills the last column.
  let room = MAX_COLUMNS - 1;
  const out: Token[] = [];
  for (const token of line) {
    if (token.text.length >= room) {
      out.push({ text: token.text.slice(0, room) + "…", type: token.type });
      break;
    }
    out.push(token);
    room -= token.text.length;
  }
  return { line: out, clipped: true };
}

/** Draws the snippet on a 2× canvas. `notice` explains any truncation. */
export function renderCodeCanvas(options: CodeImageOptions) {
  const theme: CodeTheme = codeThemes[options.theme];
  const text = options.language === "text";
  const font = `${options.fontSize}px ${text ? SANS : MONO}`;
  const lineHeight = Math.round(options.fontSize * (text ? 1.6 : 1.55));
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  context.font = font;

  let lines = text
    ? wrap(context, options.code.replace(/\t/g, "  "), Math.max(MIN_WIDTH, options.fontSize * 34))
    : splitLines(tokenize(options.code.replace(/\r\n?/g, "\n"), options.language));
  const notices: string[] = [];
  const titled = options.title.trim() !== "" || !text;
  const chrome = titled ? BAR : PAD / 2;
  const maxLines = Math.min(MAX_LINES, Math.floor((MAX_CANVAS / SCALE - chrome - PAD * 2) / lineHeight));
  if (lines.length > maxLines) {
    notices.push(`Showing the first ${maxLines} of ${lines.length} lines.`);
    lines = lines.slice(0, maxLines);
  }
  if (!text) {
    let clipped = false;
    lines = lines.map((line) => {
      const result = clip(line);
      clipped ||= result.clipped;
      return result.line;
    });
    if (clipped) notices.push(`Lines longer than ${MAX_COLUMNS} characters are cut off.`);
  }

  const gutter = options.lineNumbers && !text ? context.measureText(String(lines.length)).width + options.fontSize * 1.5 : 0;
  const longest = Math.max(0, ...lines.map((line) => context.measureText(line.map((t) => t.text).join("")).width));
  // Wide enough for MAX_COLUMNS at any font size, so no line loses its end to the canvas edge.
  const width = Math.round(Math.min(MAX_CANVAS / SCALE, Math.max(MIN_WIDTH, longest + gutter + PAD * 2)));
  const height = Math.round(chrome + PAD + lines.length * lineHeight + PAD * (titled ? 0.9 : 1));

  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  context.scale(SCALE, SCALE);
  context.beginPath();
  context.roundRect(0, 0, width, height, 14);
  context.fillStyle = theme.background;
  context.fill();
  if (titled) {
    context.save();
    context.clip();
    context.fillStyle = theme.bar;
    context.fillRect(0, 0, width, BAR);
    context.restore();
    ["#ff5f57", "#febc2e", "#28c840"].forEach((color, i) => {
      context.beginPath();
      context.arc(22 + i * 20, BAR / 2, 6, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
    });
    if (options.title.trim()) {
      context.font = `500 13px ${SANS}`;
      context.fillStyle = theme.muted;
      context.textAlign = "center";
      context.textBaseline = "middle";
      const label = options.title.trim().slice(0, 80);
      context.fillText(label, width / 2, BAR / 2, width - 160);
      context.textAlign = "left";
    }
  }

  context.font = font;
  context.textBaseline = "middle";
  lines.forEach((line, row) => {
    const y = chrome + PAD + row * lineHeight + lineHeight / 2;
    if (gutter) {
      context.fillStyle = theme.muted;
      context.textAlign = "right";
      context.fillText(String(row + 1), PAD + gutter - options.fontSize * 1.2, y);
      context.textAlign = "left";
    }
    let x = PAD + gutter;
    for (const token of line) {
      context.fillStyle = token.type === "plain" ? theme.foreground : theme.colors[token.type];
      context.fillText(token.text, x, y);
      x += context.measureText(token.text).width;
    }
  });
  return { canvas, width, height, notice: notices.join(" ") };
}

export async function renderCodeImage(options: CodeImageOptions) {
  const { canvas, width, height, notice } = renderCodeCanvas(options);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("Rendering failed"))), "image/png"),
  );
  return { blob, width, height, notice };
}
