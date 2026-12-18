"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Notice = "ready" | "update" | null;

export default function ServiceWorker() {
  const [notice, setNotice] = useState<Notice>(null);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const editor = usePathname() === "/editor";

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const container = navigator.serviceWorker;
    const offer = (worker: ServiceWorker) => {
      setWaiting(worker);
      setNotice("update");
    };
    const register = async () => {
      const firstInstall = !container.controller;
      const registration = await container.register("/sw.js", { scope: "/", updateViaCache: "none" });
      if (registration.waiting && container.controller) offer(registration.waiting);
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state !== "installed") return;
          if (container.controller) offer(worker);
          else if (firstInstall) setNotice("ready");
        });
      });
      // Assets this page loaded before the worker existed.
      const ready = await container.ready;
      ready.active?.postMessage({
        type: "CACHE",
        urls: performance.getEntriesByType("resource").map((entry) => entry.name),
      });
    };
    const start = () => void register().catch(() => {});
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);

  if (!editor || !notice) return null;
  return (
    <div role="status" className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-lg bg-[#1c1c24] text-white text-xs px-3 py-2 shadow-lg">
      {notice === "ready" ? "Ready to work offline" : "Update available"}
      {notice === "update" && waiting && (
        <button
          className="font-semibold underline"
          onClick={() => {
            navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
            waiting.postMessage({ type: "SKIP_WAITING" });
          }}
        >
          Reload
        </button>
      )}
      <button aria-label="Dismiss" onClick={() => setNotice(null)}>
        ×
      </button>
    </div>
  );
}
