import type { BrowserFrame, ShadowStyle } from "@/store/useEditorStore";

/** Shared by the DOM preview and the Canvas-2D export so both render the same text. */
export const WATERMARK_FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";
export const FRAME_FONT = WATERMARK_FONT;
/** Distance in preview px between the watermark and the canvas edge. */
export const WATERMARK_MARGIN = 16;

export function frameKind(frame: BrowserFrame) {
  return frame.replace("-light", "") as Exclude<BrowserFrame, "mac-light" | "windows-light">;
}

export function frameColors(frame: BrowserFrame) {
  const light = frame.endsWith("-light");
  return {
    bar: light ? (frame === "mac-light" ? "#e8e8e8" : "#f3f3f3") : frame === "mac" ? "#2d2d2d" : "#1c1c1c",
    icon: light ? "#333333" : "#ffffff",
    text: light ? "rgba(0,0,0,0.6)" : "rgba(255,255,255,0.7)",
  };
}

/** Screen-plus-bezel aspect (width / height) of each single-device mockup. */
export const DEVICE_ASPECT = { iphone: 9 / 19, ipad: 3 / 4 } as const;

/** Largest box of the given aspect that fits inside width × height. Preview and export both size devices with it. */
export function fitAspect(width: number, height: number, aspect: number) {
  return width / height > aspect ? { width: height * aspect, height } : { width, height: width / aspect };
}

/** Shadow colour for cards and devices: the chosen colour at 50% alpha, in both preview CSS and export canvas. */
export const shadowColor = (style: ShadowStyle) => style.color + "80";
/** Like CSS box-shadow, a shadow with no blur still shows when it is offset. */
export const hasShadow = (blur: number, style: ShadowStyle) => blur > 0 || style.offsetY !== 0;
