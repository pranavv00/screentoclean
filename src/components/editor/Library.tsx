import { useEffect, useRef, useState } from "react";
import { FolderOpen, Trash2, Copy, X } from "lucide-react";
import { projects, readSource, snapshot, writeProject, type Project } from "@/lib/projects";
import { deleteRecordingFromIDB, loadRecordingsFromIDB, type ScreenRecording } from "@/lib/screenRecorder";
import { useEditorStore } from "@/store/useEditorStore";

export default function Library() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<Project[]>([]);
  const [clips, setClips] = useState<ScreenRecording[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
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
  }
  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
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
                <span className="block text-muted font-normal">
                  {new Date(item.modified).toLocaleString()}
                </span>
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
        </div>
      </dialog>
    </>
  );
}
