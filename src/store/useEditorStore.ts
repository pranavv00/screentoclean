import { fullClip, type Clip } from "@/lib/clip";
import { blankMarkup, type Markup } from "@/lib/markup";
import { create } from "zustand";
import type { ZoomKeyframe } from "@/lib/autoZoom";

export type BackgroundType = "solid" | "gradient" | "mesh" | "transparent" | "image";
export type BrowserFrame = "none" | "mac" | "mac-light" | "windows" | "windows-light" | "arc" | "minimal";
export type AspectRatio = `custom:${number}/${number}` | "auto" | "1/1" | "16/9" | "4/3" | "9/16";
export type ExportFormat = "png" | "jpeg" | "webp";
export type DeviceMockup = "none" | "iphone" | "ipad" | "two-iphones" | "macbook" | "android" | "monitor";
export type DeviceBezel = "dark" | "light";
/** Text drawn on the canvas above or below the card; `size` is the title size in preview px. */
export type Headline = {
  title: string;
  subtitle: string;
  position: "top" | "bottom";
  align: "left" | "center";
  color: string;
  size: number;
  weight: 600 | 800;
};
export type AnimationStyle = "none" | "float" | "slide-in" | "3d-tilt" | "rotate";
export type WatermarkPosition = "tl" | "tr" | "bl" | "br" | "bc";
export type Watermark = { text: string; position: WatermarkPosition; color: string; size: number };
export type Border = { width: number; color: string };
export type ShadowStyle = { color: string; offsetY: number };
/** Screenshot card placement: scale factor, rotation in degrees, offset in % of canvas size. */
export type CardTransform = { scale: number; rotate: number; x: number; y: number };
export const IDENTITY_TRANSFORM: CardTransform = { scale: 1, rotate: 0, x: 0, y: 0 };
/** Perspective tilt of the card in degrees, applied before `transform`; perspective distance in preview px. */
export type Tilt = { x: number; y: number; perspective: number };
export const FLAT_TILT: Tilt = { x: 0, y: 0, perspective: 1200 };
export type LogoPosition = "tl" | "tr" | "bl" | "br";
/** Brand logo as a data URL, width in preview px, width / height, opacity 0..1. Not transformed with the card. */
export type Logo = { src: string; aspect: number; position: LogoPosition; size: number; opacity: number };

interface EditorState {
  clip: Clip;
  name: string;
  projectId: string | null;
  markup: Markup;
  image: string | null;
  isVideo: boolean;
  setImage: (url: string | null, isVideo?: boolean) => void;

  padding: number;
  setPadding: (val: number) => void;

  shadow: number;
  setShadow: (val: number) => void;

  rounded: number;
  setRounded: (val: number) => void;

  watermark: Watermark | null;
  setWatermark: (watermark: Watermark | null) => void;

  border: Border;
  setBorder: (border: Border) => void;

  shadowStyle: ShadowStyle;
  setShadowStyle: (shadowStyle: ShadowStyle) => void;

  transform: CardTransform;
  setTransform: (transform: CardTransform) => void;

  tilt: Tilt;
  setTilt: (tilt: Tilt) => void;

  logo: Logo | null;
  setLogo: (logo: Logo | null) => void;

  headline: Headline | null;
  setHeadline: (headline: Headline | null) => void;

  deviceBezel: DeviceBezel;
  setDeviceBezel: (bezel: DeviceBezel) => void;

  backgroundType: BackgroundType;
  setBackgroundType: (type: BackgroundType) => void;

  backgroundValue: string;
  setBackgroundValue: (val: string) => void;

  /** Blur radius in px applied to an uploaded image background. */
  backgroundBlur: number;
  setBackgroundBlur: (val: number) => void;

  /** URL or title text shown in the browser frame bar. */
  frameTitle: string;
  setFrameTitle: (val: string) => void;

  browserFrame: BrowserFrame;
  setBrowserFrame: (frame: BrowserFrame) => void;

  aspectRatio: AspectRatio;
  setAspectRatio: (ratio: AspectRatio) => void;

  exportFormat: ExportFormat;
  setExportFormat: (format: ExportFormat) => void;

  deviceMockup: DeviceMockup;
  setDeviceMockup: (mockup: DeviceMockup) => void;

  animationStyle: AnimationStyle;
  setAnimationStyle: (style: AnimationStyle) => void;

  // Video playback state
  videoPlaying: boolean;
  setVideoPlaying: (playing: boolean) => void;
  videoMuted: boolean;
  setVideoMuted: (muted: boolean) => void;
  videoLoop: boolean;
  setVideoLoop: (loop: boolean) => void;

  // Video export state
  isRecording: boolean;
  setIsRecording: (recording: boolean) => void;
  recordingProgress: number;
  setRecordingProgress: (progress: number) => void;

  // Screen recording state
  isScreenRecording: boolean;
  setIsScreenRecording: (recording: boolean) => void;
  screenRecordElapsed: number;
  setScreenRecordElapsed: (elapsed: number) => void;

  // Auto-zoom state
  autoZoomEnabled: boolean;
  setAutoZoomEnabled: (enabled: boolean) => void;
  autoZoomKeyframes: ZoomKeyframe[];
  setAutoZoomKeyframes: (keyframes: ZoomKeyframe[]) => void;
  autoZoomLevel: number;
  setAutoZoomLevel: (level: number) => void;
  isAnalyzingZoom: boolean;
  setIsAnalyzingZoom: (analyzing: boolean) => void;

  // Active preset
  activePresetId: string | null;
  setActivePresetId: (id: string | null) => void;

  // Bulk apply (for master presets)
  applyPreset: (settings: {
    backgroundType: BackgroundType;
    backgroundValue: string;
    padding: number;
    shadow: number;
    rounded: number;
    browserFrame: BrowserFrame;
    aspectRatio: AspectRatio;
    deviceMockup?: DeviceMockup;
    deviceBezel?: DeviceBezel;
    headline?: Headline | null;
    activePresetId?: string;
    border?: Border;
    shadowStyle?: ShadowStyle;
    animationStyle?: AnimationStyle;
  }) => void;
}

const defaultGradient = "linear-gradient(135deg, #845EC2 0%, #D65DB1 50%, #FF9671 100%)";

export const useEditorStore = create<EditorState>((set) => ({
  markup: blankMarkup,
  name: "Untitled project",
  projectId: null,
  clip: fullClip,
  image: null,
  isVideo: false,
  setImage: (image, isVideo = false) =>
    set({
      clip: fullClip,
      projectId: null,
      name: "Untitled project",
      markup: blankMarkup,
      image,
      isVideo,
      videoMuted: true,
      videoLoop: true,
      videoPlaying: isVideo,
      activePresetId: null,
      isAnalyzingZoom: false,
      autoZoomKeyframes: [],
      autoZoomEnabled: false,
      animationStyle: "none",
      deviceMockup: "none", // reset mockups on new image
      ...(isVideo ? { aspectRatio: "auto" } : {}), // force auto ratio for videos
    }),

  padding: 64,
  setPadding: (padding) => set({ padding, activePresetId: null }),

  shadow: 30,
  setShadow: (shadow) => set({ shadow, activePresetId: null }),

  rounded: 16,
  setRounded: (rounded) => set({ rounded, activePresetId: null }),

  watermark: null,
  setWatermark: (watermark) => set({ watermark, activePresetId: null }),

  border: { width: 0, color: "#ffffff" },
  setBorder: (border) => set({ border, activePresetId: null }),

  shadowStyle: { color: "#000000", offsetY: 20 },
  setShadowStyle: (shadowStyle) => set({ shadowStyle, activePresetId: null }),

  transform: IDENTITY_TRANSFORM,
  setTransform: (transform) => set({ transform }),

  tilt: FLAT_TILT,
  setTilt: (tilt) => set({ tilt }),

  logo: null,
  setLogo: (logo) => set({ logo }),

  headline: null,
  setHeadline: (headline) => set({ headline, activePresetId: null }),

  deviceBezel: "dark",
  setDeviceBezel: (deviceBezel) => set({ deviceBezel, activePresetId: null }),

  backgroundType: "gradient",
  backgroundValue: defaultGradient,
  setBackgroundType: (backgroundType) =>
    set(({ backgroundValue }) => {
      if (backgroundType === "solid" && !backgroundValue.startsWith("#")) {
        backgroundValue = "#000000";
      } else if (backgroundType === "gradient" && !backgroundValue.includes("gradient(")) {
        backgroundValue = defaultGradient;
      }
      return { backgroundType, backgroundValue, activePresetId: null };
    }),
  setBackgroundValue: (backgroundValue) => set({ backgroundValue, activePresetId: null }),
  backgroundBlur: 0,
  setBackgroundBlur: (backgroundBlur) => set({ backgroundBlur, activePresetId: null }),
  frameTitle: "",
  setFrameTitle: (frameTitle) => set({ frameTitle, activePresetId: null }),

  browserFrame: "mac",
  setBrowserFrame: (browserFrame) => set({ browserFrame, deviceMockup: "none", activePresetId: null }),

  aspectRatio: "auto",
  setAspectRatio: (aspectRatio) => set({ aspectRatio, activePresetId: null }),

  exportFormat: "png",
  setExportFormat: (exportFormat) => set({ exportFormat }),

  deviceMockup: "none",
  setDeviceMockup: (deviceMockup) => set({ deviceMockup, browserFrame: "none", activePresetId: null }),

  animationStyle: "none",
  setAnimationStyle: (animationStyle) => set({ animationStyle, activePresetId: null }),

  // Video playback
  videoPlaying: false,
  setVideoPlaying: (videoPlaying) => set({ videoPlaying }),
  videoMuted: true,
  setVideoMuted: (videoMuted) => set({ videoMuted }),
  videoLoop: true,
  setVideoLoop: (videoLoop) => set({ videoLoop }),

  // Video export
  isRecording: false,
  setIsRecording: (isRecording) => set({ isRecording }),
  recordingProgress: 0,
  setRecordingProgress: (recordingProgress) => set({ recordingProgress }),

  // Screen recording
  isScreenRecording: false,
  setIsScreenRecording: (isScreenRecording) => set({ isScreenRecording }),
  screenRecordElapsed: 0,
  setScreenRecordElapsed: (screenRecordElapsed) => set({ screenRecordElapsed }),

  // Auto-zoom
  autoZoomEnabled: false,
  setAutoZoomEnabled: (autoZoomEnabled) => set({ autoZoomEnabled }),
  autoZoomKeyframes: [],
  setAutoZoomKeyframes: (autoZoomKeyframes) => set({ autoZoomKeyframes }),
  autoZoomLevel: 1.2,
  setAutoZoomLevel: (autoZoomLevel) => set({ autoZoomLevel }),
  isAnalyzingZoom: false,
  setIsAnalyzingZoom: (isAnalyzingZoom) => set({ isAnalyzingZoom }),

  // Presets
  activePresetId: null,
  setActivePresetId: (activePresetId) => set({ activePresetId }),

  applyPreset: (settings) =>
    set({
      ...settings,
      deviceMockup: settings.deviceMockup || "none",
      deviceBezel: settings.deviceBezel ?? "dark",
      animationStyle: settings.animationStyle || "none",
      border: settings.border ?? { width: 0, color: "#ffffff" },
      shadowStyle: settings.shadowStyle ?? { color: "#000000", offsetY: 20 },
    }),
}));

useEditorStore.subscribe((next, previous) => {
  if (previous.image?.startsWith("blob:") && next.image !== previous.image) {
    URL.revokeObjectURL(previous.image);
  }
});
