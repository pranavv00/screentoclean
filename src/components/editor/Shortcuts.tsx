import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { toolShortcuts } from "./MarkupEditor";

// Each entry mirrors a binding in Workspace.tsx, MarkupEditor.tsx or MarkupCanvas.tsx.
const groups: { name: string; keys: [string, string][] }[] = [
  {
    name: "General",
    keys: [
      ["?", "Show keyboard shortcuts"],
      ["⌘/Ctrl K", "Open commands"],
      ["⌘/Ctrl O", "Import screenshot or video"],
      ["⌘/Ctrl Z", "Undo"],
      ["⌘/Ctrl ⇧ Z", "Redo"],
      ["Esc", "Close panel, exit preview or dismiss an error"],
    ],
  },
  {
    name: "Canvas",
    keys: [
      ["⇧ Click", "Add to or remove from the selection"],
      ["Alt Drag", "Move without snapping"],
      ["⇧ Drag rotate handle", "Rotate in 15° steps"],
      ["⇧ Drag handle", "Keep proportions while resizing"],
      ["Esc", "Cancel the current drag or drawing"],
    ],
  },
  {
    name: "Annotate",
    keys: [
      ...Object.entries(toolShortcuts).map(([key, tool]): [string, string] => [key.toUpperCase(), tool + " tool"]),
      ["⌘/Ctrl Z", "Undo"],
      ["⌘/Ctrl ⇧ Z", "Redo"],
      ["Delete / Backspace", "Remove selected annotations"],
      ["Arrow keys", "Nudge selection 1 px"],
      ["⇧ Arrow keys", "Nudge selection 10 px"],
    ],
  },
  {
    name: "Video",
    keys: [
      ["Space", "Play or pause"],
      ["← / →", "Step one frame (1/30 s)"],
      ["⇧ ← / →", "Step one second"],
      ["I / O", "Set in / out at the playhead"],
      ["S", "Split at the playhead"],
      ["Delete / Backspace", "Delete the selected segment"],
    ],
  },
  {
    name: "Layers",
    keys: [["⇧ Click layer", "Add to or remove from the selection"]],
  },
];

export default function Shortcuts({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label="Keyboard shortcuts"
      className="studio-commands"
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className="p-4 flex justify-between items-center border-b border-panel-border">
        <h2 className="font-semibold text-sm">Keyboard shortcuts</h2>
        <button title="Close shortcuts" onClick={() => dialog.current?.close()}>
          <X size={16} />
        </button>
      </div>
      <div className="overflow-auto p-4 grid gap-4" tabIndex={0} role="group" aria-label="Shortcut list">
        {groups.map((group) => (
          <section key={group.name}>
            <h3 className="font-semibold mb-2">{group.name}</h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {group.keys.map(([keys, action]) => (
                <div key={group.name + keys} className="contents">
                  <dt>
                    <kbd>{keys}</kbd>
                  </dt>
                  <dd className="text-muted">{action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <p className="text-muted">Video editing has no keyboard shortcuts yet.</p>
      </div>
    </dialog>
  );
}
