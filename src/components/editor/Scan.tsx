import { useEffect, useRef, useState } from "react";
import { detectors, scan, type Finding } from "@/lib/redact";

export default function Scan({
  source,
  results,
  change,
  apply,
}: {
  source: HTMLImageElement;
  results: Finding[];
  change: (next: Finding[]) => void;
  apply: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function start() {
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setStatus("Reading text on this device…");
    const timeout = setTimeout(() => {
      controller.abort();
      setStatus("Scan timed out. Retry or draw masks manually.");
      setBusy(false);
    }, 60000);
    controller.signal.addEventListener("abort", () => clearTimeout(timeout));
    try {
      const matches = await scan(source, controller.signal);
      if (controller.signal.aborted) return;
      change(matches);
      setStatus(
        matches.length ? "Review the highlighted matches." : "No matches found. Check manually.",
      );
    } catch {
      if (!controller.signal.aborted) setStatus("Could not scan. Retry or draw masks manually.");
    } finally {
      clearTimeout(timeout);
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <section className="grid gap-2">
      <p>
        English OCR runs locally and can miss secrets. Suggestions cover the matching words, or the whole line
        when OCR cannot place them. Check the export before sharing.
      </p>
      {busy ? (
        <button
          onClick={() => {
            active.current?.abort();
            setBusy(false);
            setStatus("Scan canceled.");
          }}
        >
          Cancel scan
        </button>
      ) : (
        <button className="primary" onClick={start}>
          Scan for sensitive information
        </button>
      )}
      <span role="status">{status}</span>
      {detectors.map(({ id, label }) => {
        const group = results.filter((r) => r.detector === id);
        if (!group.length) return null;
        const on = group.every((r) => r.checked);
        return (
          <label key={id}>
            {label} · {group.length}
            <input
              type="checkbox"
              disabled={busy}
              checked={on}
              onChange={() => change(results.map((r) => (r.detector === id ? { ...r, checked: !on } : r)))}
            />
          </label>
        );
      })}
      {results.length > 0 && (
        <>
          <button
            className="primary"
            disabled={busy || !results.some((r) => r.checked)}
            onClick={() => {
              apply();
              setStatus("Masks applied. Check the result.");
            }}
          >
            {results.every((r) => r.checked) ? "Redact all selected" : "Redact selected"}
          </button>
          <button
            onClick={() => {
              change([]);
              setStatus("");
            }}
          >
            Dismiss suggestions
          </button>
        </>
      )}
    </section>
  );
}
