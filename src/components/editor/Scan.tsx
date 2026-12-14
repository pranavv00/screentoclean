import { useEffect, useRef, useState } from "react";
import { scan, type Finding } from "@/lib/redact";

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
        matches.length ? "Review the highlighted lines." : "No matching lines found. Check manually.",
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
      <p>English OCR runs locally and can miss secrets. Suggestions cover entire lines.</p>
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
      {results.map((item, i) => (
        <label key={i}>
          {item.kind} · {i + 1}
          <input
            type="checkbox"
            disabled={busy}
            checked={item.checked}
            onChange={() =>
              change(results.map((found) => (found === item ? { ...item, checked: !item.checked } : found)))
            }
          />
        </label>
      ))}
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
            {results.every((r) => r.checked) ? "Redact all" : "Redact selected"}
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
