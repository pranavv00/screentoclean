import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { MAX_BODY, postThemes, postWidths, renderPostImage, type PostCardOptions, type PostStats, type PostTheme } from "@/lib/postCard";
import { useEditorStore } from "@/store/useEditorStore";

const MAX_AVATAR_BYTES = 8 * 1024 * 1024;

let last: PostCardOptions = {
  name: "Ada Park",
  handle: "adapark",
  body: "Shipped the new onboarding flow today 🚀\n\nThanks @devteam for the late nights. Notes at https://example.com/notes #buildinpublic",
  date: "Dec 18, 2026 · 9:41 AM",
  avatar: null,
  verified: true,
  theme: "light",
  stats: { replies: 24, reposts: 118, likes: 1520 },
  width: 540,
};
let lastStats: PostStats = last.stats!;

export default function PostCard({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<Element | null>(null);
  const [options, setOptions] = useState(last);
  const [preview, setPreview] = useState<{ url: string; blob: Blob; width: number; height: number; notice: string }>();
  const [error, setError] = useState("");
  const set = (patch: Partial<PostCardOptions>) => setOptions((value) => (last = { ...value, ...patch }));
  const setStat = (key: keyof PostStats, value: number) => {
    lastStats = { ...lastStats, [key]: Math.max(0, value || 0) };
    set({ stats: lastStats });
  };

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
      renderPostImage(options).then(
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
      : document.getElementById("post-card")
    )?.focus();
  }

  function pickAvatar(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file for the avatar.");
    if (file.size > MAX_AVATAR_BYTES) return setError("Choose an avatar image under 8 MB.");
    const reader = new FileReader();
    reader.onload = () => set({ avatar: String(reader.result) });
    reader.onerror = () => setError("Could not read that file.");
    reader.readAsDataURL(file);
  }

  async function use() {
    if (useEditorStore.getState().image && !window.confirm("Replace your current work with this post card?")) return;
    // Render the current fields here: the debounced preview may still show the previous text.
    const { blob } = await renderPostImage(options);
    useEditorStore.getState().setImage(URL.createObjectURL(blob), false);
    // The card is its own frame, so the editor's browser frame would double it.
    useEditorStore.setState({ browserFrame: "none", name: options.name.trim() ? `Post by ${options.name.trim()}` : "Post card" });
    dismiss();
  }

  const field = "bg-panel border border-panel-border rounded-md p-1.5 w-full min-w-0";
  const length = Array.from(options.body).length;
  return (
    <dialog
      className="studio-commands library post-card"
      aria-labelledby="post-card-title"
      ref={dialog}
      style={{ width: "min(94vw, 980px)", maxHeight: "88dvh", margin: "6dvh auto auto" }}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <div className="p-4 flex justify-between items-center border-b border-panel-border">
        <h2 id="post-card-title" className="font-semibold text-sm">
          Post card to image
        </h2>
        <button title="Close post card" aria-label="Close post card" onClick={dismiss}>
          <X size={16} />
        </button>
      </div>
      <div className="overflow-auto p-4 grid gap-3 md:grid-cols-2">
        <div className="grid gap-3 content-start">
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Name</span>
              <input className={field} maxLength={80} value={options.name} onChange={(event) => set({ name: event.target.value })} />
            </label>
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Handle</span>
              <input
                className={field}
                maxLength={60}
                value={options.handle}
                placeholder="Optional"
                onChange={(event) => set({ handle: event.target.value })}
              />
            </label>
          </div>
          <label className="grid gap-1">
            <span className="text-muted">Post text</span>
            <textarea
              aria-label="Post text"
              className={field + " text-sm min-h-40"}
              value={options.body}
              onChange={(event) => set({ body: event.target.value })}
            />
            <span className="text-muted text-xs" aria-live="polite">
              {length > MAX_BODY ? `Only the first ${MAX_BODY} characters are drawn.` : `${length} / ${MAX_BODY}`}
            </span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Date</span>
              <input
                className={field}
                maxLength={60}
                value={options.date}
                placeholder="Optional"
                onChange={(event) => set({ date: event.target.value })}
              />
            </label>
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Theme</span>
              <select className={field} value={options.theme} onChange={(event) => set({ theme: event.target.value as PostTheme })}>
                {Object.entries(postThemes).map(([value, theme]) => (
                  <option key={value} value={value}>
                    {theme.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Width</span>
              <select className={field} value={options.width} onChange={(event) => set({ width: Number(event.target.value) })}>
                {Object.entries(postWidths).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 min-w-0">
              <span className="text-muted">Avatar image</span>
              <input
                type="file"
                accept="image/*"
                className={field + " text-xs"}
                onChange={(event) => {
                  pickAvatar(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 items-center">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={options.verified} onChange={(event) => set({ verified: event.target.checked })} />
              Verified badge
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!options.stats}
                onChange={(event) => set({ stats: event.target.checked ? lastStats : null })}
              />
              Show counts
            </label>
            {options.avatar && (
              <button className="underline" onClick={() => set({ avatar: null })}>
                Remove avatar
              </button>
            )}
          </div>
          {options.stats && (
            <div className="grid grid-cols-3 gap-3">
              {(["replies", "reposts", "likes"] as const).map((key) => (
                <label key={key} className="grid gap-1 min-w-0">
                  <span className="text-muted capitalize">{key}</span>
                  <input
                    type="number"
                    min={0}
                    className={field}
                    value={options.stats![key]}
                    onChange={(event) => setStat(key, Number(event.target.value))}
                  />
                </label>
              ))}
            </div>
          )}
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
                alt="Preview of the post card"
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
          <button className="bg-accent text-white p-2 rounded-md" disabled={!preview} onClick={use}>
            Use in editor
          </button>
        </div>
      </div>
    </dialog>
  );
}
