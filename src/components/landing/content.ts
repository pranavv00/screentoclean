import {
  AppWindow,
  Clapperboard,
  Code2,
  Download,
  EyeOff,
  Keyboard,
  Palette,
  PenTool,
  Ruler,
  type LucideIcon,
} from "lucide-react";

export const features: { icon: LucideIcon; title: string; body: string; items: string[] }[] = [
  {
    icon: Palette,
    title: "Backgrounds and styling",
    body: "Start from a one-click preset, then tune every detail.",
    items: ["Gradient, solid and transparent backgrounds", "Custom gradients", "Padding, shadow and rounded corners", "Borders and watermark text"],
  },
  {
    icon: AppWindow,
    title: "Frames and mockups",
    body: "Put your screenshot in context in one click.",
    items: ["macOS, Windows, Arc and minimal browser frames", "iPhone and iPad mockups", "Two-phone layouts"],
  },
  {
    icon: Ruler,
    title: "Exact social sizes",
    body: "Pixel-exact canvases, so nothing gets cropped after you post.",
    items: ["X, LinkedIn and Instagram", "YouTube thumbnails", "Open Graph and Product Hunt"],
  },
  {
    icon: PenTool,
    title: "Crop and annotate",
    body: "Point at what matters without opening a design tool.",
    items: ["Crop, arrows, boxes and text", "Pen, numbered steps and highlight", "Spotlight, magnifier, emoji and callouts"],
  },
  {
    icon: EyeOff,
    title: "Redact on your device",
    body: "Hide what should not be shared before you share it.",
    items: ["Blur and pixelate", "On-device OCR scan that flags sensitive text", "Review every flagged line before masking"],
  },
  {
    icon: Code2,
    title: "Code and text to image",
    body: "Paste a snippet and get a clean, readable card.",
    items: ["Syntax highlighting themes", "Same backgrounds and frames as screenshots"],
  },
  {
    icon: Clapperboard,
    title: "Screen recording",
    body: "Record a walkthrough and polish it in the same place.",
    items: ["Auto-zoom that follows the action", "Trim the start and end", "MP4 or WebM export"],
  },
  {
    icon: Download,
    title: "Export and share",
    body: "Get the file you need, at the resolution you need.",
    items: ["PNG, JPEG and WebP", "1×, 2× or 3× scale", "Copy straight to the clipboard"],
  },
  {
    icon: Keyboard,
    title: "Built for speed",
    body: "Pick up where you left off and stay on the keyboard.",
    items: ["Local projects with autosave", "Portable backup files", "Command palette and keyboard shortcuts"],
  },
];

export const steps = [
  { title: "Drop in your media", body: "Paste a screenshot, drop an image, paste code, or record your screen." },
  { title: "Make it look right", body: "Pick a preset, add a frame or mockup, annotate and redact." },
  { title: "Export and post", body: "Choose a social size or scale, then download or copy to the clipboard." },
];

export const useCases = [
  { title: "Launch posts", body: "Framed hero shots sized for X, LinkedIn and Product Hunt." },
  { title: "Docs and changelogs", body: "Consistent, annotated screenshots for every release note." },
  { title: "Bug reports", body: "Arrows, steps and redaction so the issue is obvious and safe to share." },
  { title: "Social cards", body: "Open Graph images and code cards at exact pixel sizes." },
  { title: "App store shots", body: "iPhone and iPad mockups on clean backgrounds." },
];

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
