"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Code2, Command, Eye, EyeOff, LayoutGrid, Maximize, MessageSquareQuote, Monitor, Moon, PanelLeft, Redo2, Sun, Undo2 } from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import { backgroundPresets } from "@/data/backgrounds";
import { stopScreenRecording } from "@/lib/screenRecorder";
import LeftSidebar from "./LeftSidebar";
import RightSidebar from "./RightSidebar";
import CanvasArea from "./CanvasArea";
import Topbar from "./Topbar";
import Commands from "./Commands";
import Shortcuts from "./Shortcuts";
import { useHistory } from "./useHistory";
import { importIntoEditor, receiveLaunchedFiles } from "@/lib/launch";
import { useComposition } from "./useComposition";
import MarkupEditor, { type Tool } from "./MarkupEditor";
import CodeSnippet from "./CodeSnippet";
import PostCard from "./PostCard";
import Combine from "./Combine";
import BatchExport, { type BatchMode } from "./BatchExport";
import FirstRun, { showTips } from "./FirstRun";
import { applyIntent, parseIntent, type Actions, type Intent } from "@/lib/intent";
import type { ExportSettings } from "@/lib/batch";
import "./studio.css";

const panels = ["Adjust", "Style"] as const;
const themes = ["System", "Light", "Dark"] as const;
type Theme = (typeof themes)[number];

function sample(id = "s1") {
  const bg = backgroundPresets.find((item) => item.id === id) ?? backgroundPresets[0];
  useEditorStore.setState({
    ...useEditorStore.getInitialState(),
    image: "/sample.svg",
    backgroundValue: bg.value,
    backgroundType: bg.value.startsWith("#") ? "solid" : "gradient",
  });
}

export default function Workspace() {
  const [panel, setPanel] = useState<(typeof panels)[number] | null>(null);
  const [theme, setTheme] = useState<Theme>("System");
  const [preview, setPreview] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [palette, setPalette] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const [code, setCode] = useState(false);
  const [post, setPost] = useState(false);
  const [combine, setCombine] = useState(false);
  const [batch, setBatch] = useState<{ mode: BatchMode; settings: ExportSettings } | null>(null);
  const [error, setError] = useState("");
  const image = useEditorStore((state) => state.image);
  const [tool, setTool] = useState<Tool | null>(null);
  const composition = useComposition(!!tool);
  const video = useEditorStore((state) => state.isVideo);
  const capturing = useEditorStore((state) => state.isScreenRecording);
  const exporting = useEditorStore((state) => state.isRecording);
  const history = useHistory();
  const { available, move } = history;
  const ThemeIcon = theme === "System" ? Monitor : theme === "Light" ? Sun : Moon;
  const [tips, setTips] = useState(false);
  const pending = useRef<Intent | null>(null);
  const actions: Actions = {
    sample,
    tool: setTool,
    code: () => setCode(true),
    post: () => setPost(true),
    batch: () => {
      const { exportFormat } = useEditorStore.getState();
      setBatch({ mode: "batch", settings: { format: exportFormat, scale: 2, quality: 95 } });
    },
  };
  /** Applies the editor link in the URL hash, then clears it. Returns whether there was one. */
  const launch = useEffectEvent(() => {
    const intent = parseIntent(location.hash);
    if (location.hash) window.history.replaceState(window.history.state, "", location.pathname + location.search);
    if (!intent) return false;
    if (
      intent.sample &&
      useEditorStore.getState().image &&
      !window.confirm("Replace your current work with the sample project?")
    )
      return true;
    pending.current = applyIntent(intent, actions);
    return true;
  });
  const arrive = useEffectEvent(() => {
    if (pending.current) pending.current = applyIntent(pending.current, actions);
  });
  function changeTheme(value: Theme) {
    setTheme(value);
    try {
      localStorage.setItem("studio-theme", value);
    } catch {
      /* Session only. */
    }
  }
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const close = () => setPanel(null);
    desktop.addEventListener("change", close);
    try {
      const saved = themes.find((item) => item === localStorage.getItem("studio-theme"));
      if (saved) requestAnimationFrame(() => setTheme(saved));
    } catch {
      /* Session only. */
    }
    if (!launch() && showTips()) requestAnimationFrame(() => setTips(true));
    const onHash = () => launch();
    window.addEventListener("hashchange", onHash);
    const stopWaiting = useEditorStore.subscribe((next, previous) => {
      if (next.image && !previous.image) arrive();
    });
    return () => {
      stopWaiting();
      window.removeEventListener("hashchange", onHash);
      desktop.removeEventListener("change", close);
      stopScreenRecording();
    };
  }, []);

  useEffect(() => receiveLaunchedFiles(importIntoEditor), []);
  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (palette || tool || document.querySelector("dialog[open]")) return;
    if (
      event.key === "Tab" &&
      panel &&
      !event.shiftKey &&
      event.target instanceof HTMLButtonElement &&
      event.target.getAttribute("aria-controls") === panel
    ) {
      event.preventDefault();
      document.querySelector<HTMLElement>(`#${panel} button:enabled`)?.focus();
    }
    if (event.key === "Escape") {
      if (panel) document.querySelector<HTMLButtonElement>(`button[aria-controls="${panel}"]`)?.focus();
      setPanel(null);
      setPreview(false);
      setError("");
    }
    if (
      event.key === "?" &&
      !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
    ) {
      event.preventDefault();
      setShortcuts(true);
    }
    if (!event.metaKey && !event.ctrlKey) return;
    const key = event.key.toLowerCase();
    if (key === "k") {
      event.preventDefault();
      setPalette(true);
    }
    if (event.target instanceof HTMLInputElement && event.target.type !== "range") return;
    if (key === "z" && !exporting) {
      event.preventDefault();
      move(event.shiftKey);
    }
    if (key === "o" && !exporting && !capturing) {
      event.preventDefault();
      document.getElementById("media-file")?.click();
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => shortcut(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setError("Fullscreen unavailable. Check your browser permissions.");
    }
  }
  function reveal(name: (typeof panels)[number]) {
    setPreview(false);
    setCollapsed(false);
    if (!matchMedia("(min-width: 64rem)").matches) setPanel(name);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${name} button:enabled`)?.focus());
  }
  const togglePreview = () => {
    setPanel(null);
    setPreview(!preview);
  };
  const tools = (
    <div className="studio-tools">
      <button
        title="Toggle adjustments"
        className="hidden lg:grid"
        aria-pressed={!collapsed}
        disabled={preview}
        onClick={() => setCollapsed(!collapsed)}
      >
        <PanelLeft />
      </button>
      <button
        title="Undo"
        className="hidden sm:grid"
        disabled={!available.undo || exporting}
        onClick={() => move()}
      >
        <Undo2 />
      </button>
      <button
        title="Redo"
        className="hidden sm:grid"
        disabled={!available.redo || exporting}
        onClick={() => move(true)}
      >
        <Redo2 />
      </button>
      <button
        title={preview ? "Exit preview" : "Preview"}
        className={preview ? "grid" : "hidden md:grid"}
        onClick={togglePreview}
      >
        {preview ? <EyeOff /> : <Eye />}
      </button>
      <button title="Toggle fullscreen" className="hidden lg:grid fullscreen-action" onClick={fullscreen}>
        <Maximize />
      </button>
      <button
        title={theme + " theme"}
        className="hidden md:grid"
        onClick={() => changeTheme(themes[(themes.indexOf(theme) + 1) % 3])}
      >
        <ThemeIcon />
      </button>
      <button
        id="code-image"
        title="Code or text to image"
        className="grid"
        disabled={capturing || exporting}
        onClick={() => setCode(true)}
      >
        <Code2 />
      </button>
      <button
        id="post-card"
        title="Post card to image"
        className="grid"
        disabled={capturing || exporting}
        onClick={() => setPost(true)}
      >
        <MessageSquareQuote />
      </button>
      <button
        id="combine-images"
        title="Combine screenshots"
        className="grid"
        disabled={capturing || exporting}
        onClick={() => setCombine(true)}
      >
        <LayoutGrid />
      </button>
      <button title="Commands (⌘/Ctrl K)" className="grid" onClick={() => setPalette(true)}>
        <Command />
      </button>
    </div>
  );
  return (
    <div className="studio" data-theme={theme}>
      <Topbar
        tools={tools}
        image={composition.pending ? null : composition.image}
        batch={(mode, settings) => setBatch({ mode, settings })}
      />
      {capturing && (
        <button
          className="bg-red-700 text-white text-xs p-2"
          onClick={() => document.getElementById("record-action")?.click()}
        >
          Stop screen capture
        </button>
      )}
      {composition.status && (
        <p role="status" className="text-center p-2">
          {composition.status}
        </p>
      )}
      {tool && image && !video && (
        <MarkupEditor history={history} src={image} initial={tool} close={() => setTool(null)} />
      )}
      {error && (
        <button role="alert" onClick={() => setError("")}>
          {error} ×
        </button>
      )}
      {!preview && (
        <div className="flex lg:hidden border-b border-panel-border">
          {panels.map((name) => (
            <button
              key={name}
              className="flex-1 py-3 text-sm aria-expanded:bg-accent aria-expanded:text-white"
              aria-expanded={panel === name}
              aria-controls={name}
              onClick={(event) => {
                event.currentTarget.focus();
                setPanel(panel === name ? null : name);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <div className="relative flex-1 flex overflow-hidden">
        <div
          id="Adjust"
          className={
            preview
              ? "hidden"
              : panel === "Adjust"
                ? "absolute inset-y-0 left-0 z-10 lg:static"
                : collapsed
                  ? "hidden"
                  : "hidden lg:block"
          }
        >
          <LeftSidebar edit={() => setTool("Redact")} />
        </div>
        <div className="contents" inert={panel !== null}>
          {!composition.status && <CanvasArea image={composition.image} preview={preview} sample={sample} />}
        </div>
        <div
          id="Style"
          className={
            preview
              ? "hidden"
              : panel === "Style"
                ? "absolute inset-y-0 right-0 z-10 lg:static"
                : "hidden lg:block"
          }
        >
          <RightSidebar />
        </div>
      </div>
      {code && <CodeSnippet close={() => setCode(false)} />}
      {post && <PostCard close={() => setPost(false)} />}
      {combine && <Combine close={() => setCombine(false)} />}
      {batch && <BatchExport {...batch} close={() => setBatch(null)} />}
      {palette && (
        <Commands
          close={() => setPalette(false)}
          commands={[
            ...(image && !video && !capturing
              ? (
                  [
                    "Select",
                    "Redact",
                    "Blur",
                    "Pixelate",
                    "Spotlight",
                    "Magnifier",
                    "Emoji",
                    "Callout",
                    "Arrow",
                    "Text",
                    "Crop",
                    "Box",
                    "Ellipse",
                    "Highlight",
                    "Line",
                    "Pen",
                    "Step",
                    "Measure",
                  ] as const
                ).map((kind) => ({
                  label: kind + " screenshot",
                  run: () => setTool(kind),
                }))
              : []),
            ...(!capturing && !exporting
              ? [
                  { label: "Open local projects", run: () => document.getElementById("projects")?.click() },
                  {
                    label: "Import screenshot or video",
                    shortcut: "⌘/Ctrl O",
                    run: () => document.getElementById("media-file")?.click(),
                  },
                  { label: "Create image from code or text", run: () => setCode(true) },
                  { label: "Create image from a post card", run: () => setPost(true) },
                  { label: "Combine screenshots into one image", run: () => setCombine(true) },
                  ...(!image ? [{ label: "Try sample project", run: () => sample() }] : []),
                ]
              : []),
            ...(!exporting
              ? [
                  {
                    label: capturing ? "Stop recording" : "Start recording",
                    run: () => {
                      reveal("Adjust");
                      document.getElementById("record-action")?.click();
                    },
                  },
                ]
              : []),
            { label: "Backgrounds and presets", run: () => reveal("Style") },
            { label: "Adjust layout and frames", run: () => reveal("Adjust") },
            ...(available.undo && !exporting
              ? [{ label: "Undo", shortcut: "⌘/Ctrl Z", run: () => move() }]
              : []),
            ...(available.redo && !exporting
              ? [{ label: "Redo", shortcut: "⌘/Ctrl ⇧ Z", run: () => move(true) }]
              : []),
            { label: preview ? "Exit preview" : "Preview", run: togglePreview },
            ...(document.fullscreenEnabled ? [{ label: "Toggle fullscreen", run: fullscreen }] : []),
            { label: "Keyboard shortcuts", shortcut: "?", run: () => setShortcuts(true) },
            { label: "Show tips", run: () => setTips(true) },
            ...themes.map((value) => ({ label: value + " theme", run: () => changeTheme(value) })),
            ...(composition.image && !composition.pending && !capturing && !exporting
              ? [
                  {
                    label: "Export current format",
                    run: () => document.getElementById("export-action")?.click(),
                  },
                  ...(video
                    ? []
                    : [
                        {
                          label: "Export all social sizes",
                          run: () => document.getElementById("export-sizes")?.click(),
                        },
                        {
                          label: "Batch export screenshots",
                          run: () => document.getElementById("export-batch")?.click(),
                        },
                      ]),
                ]
              : []),
          ]}
        />
      )}
      {shortcuts && <Shortcuts close={() => setShortcuts(false)} />}
      {tips && <FirstRun close={() => setTips(false)} />}
    </div>
  );
}
