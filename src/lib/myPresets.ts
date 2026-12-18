import { useEditorStore } from "@/store/useEditorStore";

const KEY = "screentoclean:my-presets";

type EditorState = ReturnType<typeof useEditorStore.getState>;

export function presetStyle(state: EditorState) {
  const {
    backgroundType,
    backgroundValue,
    backgroundBlur,
    padding,
    shadow,
    rounded,
    browserFrame,
    frameTitle,
    aspectRatio,
    border,
    shadowStyle,
    watermark,
  } = state;
  return {
    backgroundType,
    backgroundValue,
    backgroundBlur,
    padding,
    shadow,
    rounded,
    browserFrame,
    frameTitle,
    aspectRatio,
    border,
    shadowStyle,
    watermark,
  };
}

export type MyPreset = { id: string; name: string; style: ReturnType<typeof presetStyle> };

export function readMyPresets(): MyPreset[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

/** Throws when localStorage is full (large image backgrounds). */
export function writeMyPresets(presets: MyPreset[]) {
  localStorage.setItem(KEY, JSON.stringify(presets));
}
