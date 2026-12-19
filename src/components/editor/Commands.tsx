import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

export type Command = { label: string; run: () => void; shortcut?: string };

export default function Commands({ commands, close }: { commands: Command[]; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const results = commands.filter((item) => item.label.toLowerCase().includes(query.toLowerCase().trim()));
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    dialog.current?.querySelector("[data-active=true]")?.scrollIntoView({ block: "nearest" });
  }, [index]);
  function execute(command: Command) {
    dialog.current?.close();
    command.run();
  }
  return (
    <dialog
      ref={dialog}
      aria-label="Commands"
      onClose={close}
      className="studio-commands"
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className="flex items-center gap-3 border-b border-panel-border p-4">
        <Search size={18} />
        <input
          type="search"
          aria-label="Search commands"
          placeholder="Search commands…"
          className="flex-1 min-w-0 outline-none"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIndex(0);
          }}
          onKeyDown={(event) => {
            if (!results.length) return;
            if (event.key === "Enter") {
              // Closing returns focus to the opener at once; an unprevented Enter would then press it too.
              event.preventDefault();
              execute(results[index] ?? results[0]);
            }
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setIndex((index + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
            }
          }}
        />
        <button onClick={() => dialog.current?.close()}>Esc</button>
      </div>
      <div className="p-2 overflow-auto">
        <span role="status" className="sr-only">
          {results[index]?.label}
        </span>
        {results.map((command, i) => (
          <button
            key={command.label}
            data-active={index === i}
            onClick={() => execute(command)}
            className="flex justify-between w-full px-3 py-2 rounded-md"
          >
            {command.label}
            <kbd>{command.shortcut}</kbd>
          </button>
        ))}
        {!results.length && <p className="p-3">No matching commands</p>}
      </div>
    </dialog>
  );
}
