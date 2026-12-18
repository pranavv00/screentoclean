import { useEffect, useRef, useState } from "react";
import { FolderOpen, Trash2, Copy, X, Download, Pencil } from "lucide-react";
import { download, exportBackup, importBackup, MAX_BACKUP_BYTES, parseBackup } from "@/lib/backup";
import {
  projects, readSource, snapshot, writeProject, type Project } from "@/lib/projects";
import { deleteRecordingFromIDB, loadRecordingsFromIDB, type ScreenRecording } from "@/lib/screenRecorder";
import { useEditorStore } from "@/store/useEditorStore";

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
const units = [
  ["year", 31536000],
  ["month", 2592000],
  ["week", 604800],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
] as const;
function ago(time: number) {
  const seconds = (time - Date.now()) / 1000;
  for (const [unit, size] of units)
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  return "just now";
}
function megabytes(bytes: number) {
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

export default function Library() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<Project[]>([]);
  const [clips, setClips] = useState<ScreenRecording[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [notice, setNotice] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ usage: number; quota: number; persisted: boolean } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { image, isVideo, projectId, isRecording, isScreenRecording } = useEditorStore();
  const pending = useRef(Promise.resolve());

  useEffect(() => {
    if (!projectId || !image) return;

    let revision = 0;
    function save() {
      const state = useEditorStore.getState();
      if (state.projectId !== projectId || !projectId) return;
      const current = ++revision;
      setStatus("Saving…");
      pending.current = pending.current
        .then(async () => {
          if (current !== revision) return;

          await writeProject({
            id: projectId,
            name: state.name.trim() || "Untitled project",
            version: 1,
            modified: Date.now(),
            style: snapshot(state),
          });
          if (current === revision) setStatus("Saved locally");
        })
        .catch(() => setStatus("Save failed"));
    }
    const unsubscribe = useEditorStore.subscribe(save);
    return () => {
      unsubscribe();
    };
  }, [projectId, image]);

  useEffect(() => () => clips.forEach((clip) => URL.revokeObjectURL(clip.blobUrl)), [clips]);

  async function refresh() {
    const [list, recordings] = await Promise.all([projects(), loadRecordingsFromIDB()]);
    setItems(list);
    setClips(recordings);
    if (navigator.storage?.estimate) {
      const [{ usage = 0, quota = 0 }, persisted] = await Promise.all([
        navigator.storage.estimate(),
        navigator.storage.persisted?.() ?? false,
      ]);
      setStorage({ usage, quota, persisted });
    }
  }
  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await pending.current;
      await action();
    } catch {
      setError("Local storage unavailable or full. Download your work before closing this tab.");
    } finally {
      setBusy(false);
    }
  }
  function close() {
    dialog.current?.close();
    setItems([]);
    setClips([]);
    setQuery("");
  }
  async function save() {
    if (!image || isVideo) return;
    const state = useEditorStore.getState();
    const original = await (await fetch(image)).blob();
    const id = crypto.randomUUID();
    await writeProject(
      { id, version: 1, modified: Date.now(), name: state.name, style: snapshot(state) },
      { type: original.type, bytes: await original.arrayBuffer() },
    );
    useEditorStore.setState({ projectId: id });
    setStatus("Saved locally");
    await refresh();
  }
  async function importFile(chosen: File) {
    if (chosen.size > MAX_BACKUP_BYTES) {
      setNotice("");
      setError("This backup is larger than 200 MB and was not imported.");
      return;
    }
    setNotice("");
    const backup = parseBackup(await chosen.text());
    if (typeof backup === "string") {
      setError(backup);
      return;
    }
    await perform(async () => {
      const refused = await importBackup(backup);
      if (refused) {
        setError(refused);
        return;
      }
      await refresh();
      const count = backup.projects.length;
      setNotice(`Imported ${count} project${count === 1 ? "" : "s"}.`);
    });
  }
  function replace() {
    return (
      !image ||
      (projectId && status === "Saved locally") ||
      window.confirm("Replace the current work? Unsaved changes will be lost.")
    );
  }
  const filtered = items.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <button
        id="projects"
        title="Local projects"
        aria-label="Local projects"
        disabled={isRecording || isScreenRecording}
        className="flex items-center gap-2 p-1.5 rounded-md hover:bg-foreground/5 shrink-0"
        onClick={() => {
          dialog.current?.showModal();
          void perform(refresh);
        }}
      >
        <FolderOpen size={16} />
        {projectId && (
          <span className="hidden lg:block text-muted" role="status">
            {status}
          </span>
        )}
      </button>
      <dialog
        className="studio-commands library"
        aria-label="Local projects"
        ref={dialog}
        onCancel={(event) => {
          event.preventDefault();
          if (!busy) close();
        }}
      >
        <div className="p-4 flex justify-between items-center border-b border-panel-border">
          <h2 className="font-semibold text-sm">Local projects</h2>
          <button title="Close projects" disabled={busy} onClick={close}>
            <X size={16} />
          </button>
        </div>
        <div className="overflow-auto p-4 grid gap-3">
          <p className="text-muted leading-relaxed">
            Saving a screenshot enables autosave for this project. This browser keeps the{" "}
            <strong>unredacted original</strong> and editable layers. Clearing site data or browser eviction
            can remove them.
          </p>
          {image && !isVideo && !projectId && (
            <button
              disabled={busy}
              className="bg-accent text-white p-2 rounded-md"
              onClick={() => perform(save)}
            >
              Save project locally
            </button>
          )}
          {projectId && <p>{status} · Rename in the toolbar.</p>}
          {busy && <p role="status">Updating library…</p>}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              className="rounded-md border border-panel-border px-2 py-1"
              onClick={() => file.current?.click()}
            >
              Import backup
            </button>
            <input
              ref={file}
              type="file"
              hidden
              aria-label="Backup file"
              accept=".json,application/json"
              onChange={(event) => {
                const chosen = event.target.files?.[0];
                event.target.value = "";
                if (chosen) void importFile(chosen);
              }}
            />
            {items.length > 0 && (
              <button
                disabled={busy}
                className="rounded-md border border-panel-border px-2 py-1"
                onClick={() =>
                  perform(async () => download(await exportBackup(items), "ScreenToClean projects"))
                }
              >
                Export all
              </button>
            )}
          </div>
          <input
            type="search"
            aria-label="Search projects"
            placeholder="Search screenshots"
            className="rounded-md border border-panel-border p-2"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {!filtered.length && !busy && !error && <p>No matching screenshots</p>}
          {filtered.map((item) => (
            <div key={item.id} className="flex items-center gap-2">
              {renaming === item.id ? (
                <input
                  autoFocus
                  aria-label="Rename project"
                  maxLength={80}
                  className="flex-1 min-w-0 rounded-md border border-panel-border p-1"
                  defaultValue={item.name}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      event.stopPropagation();
                      setRenaming(null);
                    }
                    if (event.key !== "Enter") return;
                    const name = event.currentTarget.value.trim().slice(0, 80) || "Untitled project";
                    setRenaming(null);
                    void perform(async () => {
                      if (projectId === item.id) useEditorStore.setState({ name });
                      else await writeProject({ ...item, name, modified: Date.now() });
                      await pending.current;
                      await refresh();
                    });
                  }}
                  onBlur={() => setRenaming(null)}
                />
              ) : (
              <button
                className="flex-1 min-w-0 truncate text-left"
                disabled={busy}
                onClick={() => {
                  if (!replace()) return;
                  void perform(async () => {
                    const { type, bytes } = await readSource(item.id);
                    useEditorStore.setState({
                      ...useEditorStore.getInitialState(),
                      ...item.style,
                      name: item.name,
                      projectId: item.id,
                      image: URL.createObjectURL(new Blob([bytes], { type })),
                    });
                    setStatus("Saved locally");
                    close();
                  });
                }}
              >
                {item.name}
                <span
                  className="block text-muted font-normal"
                  title={new Date(item.modified).toLocaleString()}
                >
                  Modified {ago(item.modified)}
                </span>
              </button>
              )}
              <button title="Rename project" disabled={busy} onClick={() => setRenaming(item.id)}>
                <Pencil size={15} />
              </button>
              <button
                title="Export backup"
                disabled={busy}
                onClick={() => perform(async () => download(await exportBackup([item]), item.name))}
              >
                <Download size={15} />
              </button>
              <button
                title="Duplicate project"
                disabled={busy}
                onClick={() =>
                  perform(async () => {
                    await writeProject(
                      { ...item, name: item.name + " copy", id: crypto.randomUUID(), modified: Date.now() },
                      await readSource(item.id),
                    );
                    await refresh();
                  })
                }
              >
                <Copy size={15} />
              </button>
              <button
                title="Delete project"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm("Permanently delete this saved project and its original from the library?")
                  )
                    void perform(async () => {
                      await writeProject({ deleteId: item.id });
                      if (projectId === item.id) useEditorStore.setState({ projectId: null });
                      await refresh();
                    });
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {clips.length > 0 && <h3>Screen recordings</h3>}
          {clips.map((clip) => (
            <div key={clip.id} className="flex gap-2">
              <button
                className="flex-1 text-left"
                disabled={busy}
                onClick={() => {
                  if (!replace()) return;
                  useEditorStore.getState().setImage(URL.createObjectURL(clip.blob), true);
                  close();
                }}
              >
                {new Date(clip.timestamp).toLocaleString()}
              </button>
              <button
                title="Delete recording"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Delete this recording from this browser?"))
                    void perform(async () => {
                      await deleteRecordingFromIDB(clip.id);
                      await refresh();
                    });
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {storage && (
            <div className="flex flex-wrap items-center gap-2 border-t border-panel-border pt-3 text-muted">
              <span>
                This site uses {megabytes(storage.usage)}
                {storage.quota > 0 && <> of {megabytes(storage.quota)} available</>}.{" "}
                {storage.persisted
                  ? "Storage is kept: the browser will not evict it automatically."
                  : "The browser may clear it under storage pressure."}
              </span>
              {!storage.persisted && navigator.storage?.persist && (
                <button
                  disabled={busy}
                  className="rounded-md border border-panel-border px-2 py-1"
                  onClick={() =>
                    perform(async () => {
                      const granted = await navigator.storage.persist();
                      setStorage({ ...storage, persisted: granted });
                      setNotice(
                        granted
                          ? "Storage is now kept."
                          : "The browser declined to keep storage. Export backups to protect your work.",
                      );
                    })
                  }
                >
                  Keep storage
                </button>
              )}
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
