export const featureRows: { title: string; body: string; specs: [string, string][] }[] = [
  {
    title: "Style",
    body: "Start from a preset, then change one thing at a time. Every value is a number you can type.",
    specs: [
      ["Backgrounds", "gradient, solid, transparent, custom gradients"],
      ["Layout", "padding, shadow, corner radius, border"],
      ["Browser frames", "macOS, Windows, Arc, minimal"],
      ["Device mockups", "iPhone, iPad, two phones"],
      ["Watermark", "your own text, optional"],
    ],
  },
  {
    title: "Mark up and redact",
    body: "Crop, point at the thing, and hide what should not be shared. The OCR scan runs on your machine.",
    specs: [
      ["Annotate", "arrows, boxes, text, pen, numbered steps, highlight"],
      ["Focus", "spotlight, magnifier, callouts, emoji"],
      ["Redact", "blur, pixelate"],
      ["Sensitive text scan", "local OCR flags lines for you to review"],
    ],
  },
  {
    title: "Export",
    body: "Pick a platform size or a scale. Download the file or copy it straight into the post.",
    specs: [
      ["Social sizes", "X, LinkedIn, Instagram, YouTube, Product Hunt"],
      ["Open Graph", "1200×630"],
      ["Image", "PNG, JPEG, WebP at 1×, 2×, 3×"],
      ["Video", "MP4 or WebM, depending on your browser"],
      ["Clipboard", "copy the image without saving a file"],
    ],
  },
];

export const longTail: [string, string][] = [
  ["Screen recording", "record a tab, window or screen"],
  ["Auto-zoom", "follows the action in recordings"],
  ["Trim", "set in and out points"],
  ["Code to image", "syntax themes"],
  ["Text to image", "same backgrounds and frames"],
  ["Local projects", "autosave in this browser"],
  ["Backups", "portable project files"],
  ["Command palette", "⌘K / Ctrl K"],
  ["Undo, redo", "⌘Z, Shift ⌘Z"],
  ["Open a file", "⌘O"],
  ["Select tool", "V"],
  ["Nudge a layer", "arrows, Shift for 10 px"],
];

export const steps = [
  { title: "Paste or drop a screenshot.", body: "Or paste code, or record your screen. ⌘O opens a file." },
  { title: "Pick a preset and adjust.", body: "Background, frame, padding. Annotate and blur what's private." },
  { title: "Export or copy.", body: "Choose a platform size or 1×–3×. Download, or copy to the clipboard." },
];

export const useCases = ["Launch posts", "Docs and changelogs", "Bug reports", "Social and Open Graph cards", "App store screenshots"];

export const faqs: { question: string; answer: string }[] = [
  {
    question: "Is ScreenToClean free?",
    answer: "Yes. The editor is free to use and you do not need an account. ScreenToClean does not add a watermark to your exports; watermark text only appears if you add it yourself.",
  },
  {
    question: "Are my screenshots or recordings uploaded?",
    answer: "No. Images, recordings and text are processed in your browser on your device. The site host receives standard request information, such as your IP address, when you load the page, but not your media.",
  },
  {
    question: "Where is my work stored?",
    answer: "Nothing is saved until you choose to. Saved projects and completed screen recordings are kept in this browser's local storage (IndexedDB). You can download a portable backup file, delete saved projects from Local projects, or clear the site data in your browser to remove everything.",
  },
  {
    question: "How does the sensitive text scan work?",
    answer: "An English OCR model runs locally in your browser and flags lines that match common sensitive-data patterns. It can miss things or flag harmless text, so review the results and check the final image before you share it. An editable project keeps the original pixels; the exported image is the redacted copy.",
  },
  {
    question: "Can I record my screen?",
    answer: "Yes, in a desktop browser that supports screen capture. Pick a tab, window or screen, then trim the clip, adjust the auto-zoom and export as MP4 or WebM, depending on what your browser can encode.",
  },
  {
    question: "Which export formats and sizes are available?",
    answer: "PNG, JPEG and WebP at 1×, 2× or 3× scale, or exact-pixel canvases for X, LinkedIn, Instagram, YouTube, Open Graph and Product Hunt. You can also copy the result straight to your clipboard.",
  },
  {
    question: "Are there keyboard shortcuts?",
    answer: "Yes. Press Command+K or Ctrl+K to open the command palette and search every action. Command or Ctrl with Z undoes, and adding Shift redoes.",
  },
];
