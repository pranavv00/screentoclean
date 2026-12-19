"use client";

import { useState } from "react";
import { UploadCloud } from "lucide-react";
import { masterPresets } from "@/data/presets";
import { useEditorStore } from "@/store/useEditorStore";

const templateIds = ["twitter-dark", "linkedin-pro", "og-card", "dev-dark", "instagram-pastel", "minimalist"];
const templates = masterPresets.filter((item) => templateIds.includes(item.id));

const click = (id: string) => () => document.getElementById(id)?.click();

export default function EmptyState({
  open,
  drag,
  sample,
  importFiles,
}: {
  open: () => void;
  drag: boolean;
  sample: () => void;
  importFiles: (files: File[]) => void;
}) {
  const [status, setStatus] = useState("");

  async function paste() {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((kind) => kind.startsWith("image/"));
        if (!type) continue;
        const blob = await item.getType(type);
        importFiles([new File([blob], "Pasted image." + type.split("/")[1], { type })]);
        return;
      }
      setStatus("No image on the clipboard. Copy a screenshot first.");
    } catch {
      setStatus("Clipboard access was blocked. Press ⌘ / Ctrl + V instead.");
    }
  }

  return (
    <>
      <button className="empty-drop" onClick={open}>
        <UploadCloud size={36} className="text-accent mb-2" />
        {drag ? "Drop to import" : "Drag & drop a screenshot or video"}
        <small>Click to browse or paste with ⌘ / Ctrl + V</small>
      </button>
      <div className="empty-actions" role="group" aria-label="Other ways to start">
        <button onClick={paste}>Paste from clipboard</button>
        <button className="empty-primary" onClick={() => sample()}>
          Try a sample project
        </button>
        <button onClick={click("code-image")}>Code to image</button>
        <button onClick={click("post-card")}>Post card</button>
        <button onClick={click("record-action")}>Record screen</button>
      </div>
      <div className="empty-templates" role="group" aria-label="Start from a template on the sample">
        {templates.map(({ id, name, settings }) => {
          const [w, h] = settings.aspectRatio === "auto" ? [4, 3] : settings.aspectRatio.replace("custom:", "").split("/");
          return (
            <button
              key={id}
              title={name}
              onClick={() => {
                sample();
                useEditorStore.getState().applyPreset({ ...settings, activePresetId: id });
              }}
            >
              <span
                aria-hidden
                className="empty-thumb"
                style={{
                  aspectRatio: `${w} / ${h}`,
                  background: settings.backgroundValue,
                  padding: `${Math.max(4, settings.padding / 7)}px`,
                }}
              >
                <span
                  style={{
                    borderRadius: settings.rounded / 6,
                    boxShadow: `0 ${settings.shadow / 12}px ${settings.shadow / 6}px #0005`,
                  }}
                >
                  {settings.browserFrame !== "none" && <i data-frame={settings.browserFrame} />}
                  <b />
                </span>
              </span>
              {name}
            </button>
          );
        })}
      </div>
      {status && (
        <p role="status" className="empty-status">
          {status}
        </p>
      )}
    </>
  );
}
