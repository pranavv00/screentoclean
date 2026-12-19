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
    deviceMockup,
    frameTitle,
    aspectRatio,
    border,
    shadowStyle,
    watermark,
    tilt,
    logo,
  } = state;
  return {
    backgroundType,
    backgroundValue,
    backgroundBlur,
    padding,
    shadow,
    rounded,
    browserFrame,
    deviceMockup,
    frameTitle,
    aspectRatio,
    border,
    shadowStyle,
    watermark,
    tilt,
    logo,
  };
}

type Style = ReturnType<typeof presetStyle>;
/** Older presets lack deviceMockup and tilt (applying one resets both) and logo (applying one keeps the current logo). */
export type MyPreset = {
  id: string;
  name: string;
  style: Omit<Style, "deviceMockup" | "tilt" | "logo"> & Partial<Pick<Style, "deviceMockup" | "tilt" | "logo">>;
};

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
