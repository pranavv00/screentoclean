import { create } from 'zustand';
import type { ZoomKeyframe } from '@/lib/autoZoom';

export type BackgroundType = 'solid' | 'gradient' | 'mesh' | 'transparent';
export type BrowserFrame = 'none' | 'mac' | 'windows' | 'arc' | 'minimal';
export type AspectRatio = 'auto' | '1/1' | '16/9' | '4/3' | '9/16';
export type ExportFormat = 'png' | 'jpeg' | 'webp';
export type DeviceMockup = 'none' | 'iphone' | 'ipad' | 'two-iphones';
export type AnimationStyle = 'none' | 'float' | 'slide-in' | '3d-tilt' | 'rotate';

interface EditorState {
  image: string | null;
  isVideo: boolean;
  setImage: (url: string | null, isVideo?: boolean) => void;
  
  padding: number;
  setPadding: (val: number) => void;
  
  shadow: number;
  setShadow: (val: number) => void;
  
  rounded: number;
  setRounded: (val: number) => void;
  
  backgroundType: BackgroundType;
  setBackgroundType: (type: BackgroundType) => void;
  
  backgroundValue: string;
  setBackgroundValue: (val: string) => void;
  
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
    animationStyle?: AnimationStyle;
  }) => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  image: null,
  isVideo: false,
  setImage: (image, isVideo = false) => set({ 
    image, isVideo, videoPlaying: false, 
    autoZoomKeyframes: [], autoZoomEnabled: false,
    animationStyle: 'none', deviceMockup: 'none', // reset mockups on new image
    ...(isVideo ? { aspectRatio: 'auto' } : {}) // force auto ratio for videos
  }),
  
  padding: 64,
  setPadding: (padding) => set({ padding, activePresetId: null }),
  
  shadow: 30,
  setShadow: (shadow) => set({ shadow, activePresetId: null }),
  
  rounded: 16,
  setRounded: (rounded) => set({ rounded, activePresetId: null }),
  
  backgroundType: 'gradient',
  backgroundValue: 'linear-gradient(135deg, #845EC2 0%, #D65DB1 50%, #FF9671 100%)',
  setBackgroundType: (backgroundType) => set({ backgroundType, activePresetId: null }),
  setBackgroundValue: (backgroundValue) => set({ backgroundValue, activePresetId: null }),
  
  browserFrame: 'mac',
  setBrowserFrame: (browserFrame) => set({ browserFrame, deviceMockup: 'none', activePresetId: null }),

  aspectRatio: 'auto',
  setAspectRatio: (aspectRatio) => set({ aspectRatio, activePresetId: null }),

  exportFormat: 'png',
  setExportFormat: (exportFormat) => set({ exportFormat }),

  deviceMockup: 'none',
  setDeviceMockup: (deviceMockup) => set({ deviceMockup, browserFrame: 'none', activePresetId: null }),

  animationStyle: 'none',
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

  applyPreset: (settings) => set({
    ...settings,
    deviceMockup: settings.deviceMockup || 'none',
    animationStyle: settings.animationStyle || 'none'
  }),
}));
