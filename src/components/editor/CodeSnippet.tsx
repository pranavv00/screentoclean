import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { codeThemes, languages, renderCodeImage, type CodeImageOptions, type Language, type ThemeId } from "@/lib/codeImage";
import { useEditorStore } from "@/store/useEditorStore";

const SAMPLE = `// Debounce any function call
export function debounce<T extends unknown[]>(fn: (...args: T) => void, wait = 200) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: T) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

const save = debounce((text: string) => console.log("Saved", text.length), 300);
save("Hello, world!");`;

let last: CodeImageOptions = {
  code: SAMPLE,
  language: "javascript",
  theme: "midnight",
  fontSize: 16,
  lineNumbers: true,
  title: "debounce.ts",
};

export default function CodeSnippet({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<Element | null>(null);
  const [options, setOptions] = useState(last);
  const [preview, setPreview] = useState<{ url: string; blob: Blob; width: number; height: number; notice: string }>();
  const [error, setError] = useState("");
  const set = (patch: Partial<CodeImageOptions>) => setOptions((value) => (last = { ...value, ...patch }));

  useEffect(() => {
    trigger.current = document.activeElement;
    // Wait a frame so the key press that opened us (Enter in the palette) cannot activate a control in here.
    const frame = requestAnimationFrame(() => {
      dialog.current?.showModal();
      dialog.current?.querySelector("textarea")?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      renderCodeImage(options).then(
        (result) => {
          if (cancelled) return;
          setPreview({ ...result, url: URL.createObjectURL(result.blob) });
          setError("");
        },
        () => !cancelled && setError("Could not render the image."),
      );
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [options]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview.url), [preview]);

  function dismiss() {
    dialog.current?.close();
    close();
    const target = trigger.current;
    (target instanceof HTMLElement && target.isConnected && target !== document.body
      ? target
      : document.getElementById("code-image")
    )?.focus();
  }

  async function use() {
    if (useEditorStore.getState().image && !window.confirm("Replace your current work with this code image?")) return;
    // Render the current text here: the debounced preview may still show the previous snippet.
    const { blob } = await renderCodeImage(options);
    const state = useEditorStore.getState();
    state.setImage(URL.createObjectURL(blob), false);
    // The snippet draws its own window chrome, so the editor frame would double it.
    useEditorStore.setState({ browserFrame: "none", name: options.title.trim().slice(0, 80) || (options.language === "text" ? "Text snippet" : "Code snippet") });
    dismiss();
  }

  const field = "bg-panel border border-panel-border rounded-md p-1.5 w-full min-w-0";
  return (
    <dialog
      className="studio-commands library code-snippet"
      aria-labelledby="code-snippet-title"
      ref={dialog}
      style={{ width: "min(94vw, 980px)", maxHeight: "88dvh", margin: "6dvh auto auto" }}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <div className="p-4 flex justify-between items-center border-b border-panel-border">
        <h2 id="code-snippet-title" className="font-semibold text-sm">
          Code or text to image
        </h2>
        <button title="Close code to image" aria-label="Close code to image" onClick={dismiss}>
          <X size={16} />
        </button>
      </div>
      <div className="overflow-auto p-4 grid gap-3 md:grid-cols-2">
        <div className="grid gap-3 content-start">
          <label className="grid gap-1">
            <span className="text-muted">Code or text</span>
            <textarea
              aria-label="Code or text"
              className={field + " font-mono text-xs min-h-64"}
              spellCheck={false}
              wrap={options.language === "text" ? "soft" : "off"}
              value={options.code}
              onChange={(event) => set({ code: event.target.value })}
              onKeyDown={(event) => {
                if (event.key !== "Tab" || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return;
                event.preventDefault();
                const area = event.currentTarget;
                const { selectionStart: start, selectionEnd: end, value } = area;
                set({ code: value.slice(0, start) + "  " + value.slice(end) });
                requestAnimationFrame(() => area.setSelectionRange(start + 2, start + 2));
              }}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Language</span>
              <select
                className={field}
                value={options.language}
                onChange={(event) => set({ language: event.target.value as Language })}
              >
                {Object.entries(languages).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Theme</span>
              <select
                className={field}
                value={options.theme}
                onChange={(event) => set({ theme: event.target.value as ThemeId })}
              >
                {Object.entries(codeThemes).map(([value, theme]) => (
                  <option key={value} value={value}>
                    {theme.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              <span className="text-muted">Font size</span>
              <select
                className={field}
                value={options.fontSize}
                onChange={(event) => set({ fontSize: Number(event.target.value) })}
              >
                {[12, 14, 16, 18, 20, 24, 28].map((size) => (
                  <option key={size} value={size}>
                    {size}px
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              <span className="text-muted">Window title</span>
              <input
                className={field}
                value={options.title}
                placeholder="Optional"
                onChange={(event) => set({ title: event.target.value })}
              />
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={options.lineNumbers}
              disabled={options.language === "text"}
              onChange={(event) => set({ lineNumbers: event.target.checked })}
            />
            Line numbers
          </label>
        </div>
        <div className="grid gap-3 content-start">
          <div
            className="rounded-md border border-panel-border p-3 grid place-items-center overflow-auto max-h-[52dvh]"
            style={{ background: "repeating-conic-gradient(#8881 0 25%, transparent 0 50%) 0 0 / 16px 16px" }}
          >
            {preview && (
              /* eslint-disable-next-line @next/next/no-img-element -- local blob preview */
              <img
                src={preview.url}
                alt="Preview of the code image"
                width={preview.width}
                height={preview.height}
                className="max-w-full h-auto"
              />
            )}
          </div>
          <p role="status" className="text-muted">
            {preview ? `${preview.width * 2} × ${preview.height * 2} px` : "Rendering…"}
            {preview?.notice ? " · " + preview.notice : ""}
          </p>
          {error && <p role="alert">{error}</p>}
          <button
            className="bg-accent text-white p-2 rounded-md"
            disabled={!preview || !options.code.trim()}
            onClick={use}
          >
            Use in editor
          </button>
        </div>
      </div>
    </dialog>
  );
}
