import { useSyncExternalStore } from "react";

const KEY = "screentoclean:brand-colors";
const EVENT = "screentoclean:brand-colors";
const MAX = 8;

let cache: { raw: string | null; colors: string[] } = { raw: null, colors: [] };

function read(): string[] {
  const raw = localStorage.getItem(KEY);
  if (raw === cache.raw) return cache.colors;
  let colors: string[] = [];
  try {
    const value = JSON.parse(raw ?? "[]");
    if (Array.isArray(value)) colors = value.filter((color) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color));
  } catch {}
  cache = { raw, colors };
  return colors;
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const none: string[] = [];

/** Saved brand colours, newest first, shared by every colour control. */
export function useBrandColors() {
  return useSyncExternalStore(subscribe, read, () => none);
}

export function writeBrandColors(colors: string[]) {
  localStorage.setItem(KEY, JSON.stringify([...new Set(colors.map((color) => color.toLowerCase()))].slice(0, MAX)));
  window.dispatchEvent(new Event(EVENT));
}
