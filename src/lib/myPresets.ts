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
  };
}

/** Presets saved before deviceMockup was stored have no mockup: frame and mockup are exclusive. */
export type MyPreset = {
  id: string;
  name: string;
  style: Omit<ReturnType<typeof presetStyle>, "deviceMockup"> & Partial<Pick<EditorState, "deviceMockup">>;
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
