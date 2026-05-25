"use client";

import { useEditorStore, BrowserFrame, AspectRatio, DeviceMockup, AnimationStyle } from "@/store/useEditorStore";
import {
  Monitor, Square, Minus, Plus, Sidebar, Play, Pause,
  Volume2, VolumeX, Repeat, Video, SquareSquare, ZoomIn,
  Sparkles, Smartphone, Tablet, Layers, Zap
} from "lucide-react";
import { startScreenRecording, stopScreenRecording, isRecordingActive } from "@/lib/screenRecorder";
import { generateCursorZoomKeyframes } from "@/lib/autoZoom";
import { useState } from "react";

export default function LeftSidebar() {
  const {
    padding, setPadding, shadow, setShadow, rounded, setRounded,
    browserFrame, setBrowserFrame, aspectRatio, setAspectRatio,
    isVideo, videoPlaying, setVideoPlaying, videoMuted, setVideoMuted, videoLoop, setVideoLoop,
    isScreenRecording, setIsScreenRecording, screenRecordElapsed, setScreenRecordElapsed,
    setImage, autoZoomEnabled, setAutoZoomEnabled, setAutoZoomKeyframes,
    deviceMockup, setDeviceMockup, animationStyle, setAnimationStyle
  } = useEditorStore();
  const frames: { id: BrowserFrame; label: string; icon: React.ElementType }[] = [
    { id: "none", label: "None", icon: Square },
    { id: "mac", label: "macOS", icon: Monitor },
    { id: "windows", label: "Windows", icon: Sidebar },
    { id: "arc", label: "Arc", icon: Sidebar },
  ];

  const aspectRatios: { id: AspectRatio; label: string }[] = [
    { id: "auto", label: "Auto" },
    { id: "16/9", label: "16:9" },
    { id: "1/1", label: "1:1" },
    { id: "4/3", label: "4:3" },
    { id: "9/16", label: "9:16" },
  ];

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleRecordToggle = async () => {
    if (isRecordingActive() || isScreenRecording) {
      stopScreenRecording();
    } else {
      await startScreenRecording({
        onStart: () => {
          setIsScreenRecording(true);
          setScreenRecordElapsed(0);
        },
        onTick: (elapsed) => {
          setScreenRecordElapsed(elapsed);
        },
        onStop: (recording) => {
          setIsScreenRecording(false);
          // Load the recording into the editor
          setImage(recording.blobUrl, true);
          // If there's cursor data, generate zoom keyframes
          if (recording.cursorKeyframes.length > 0) {
            const keyframes = generateCursorZoomKeyframes(recording.cursorKeyframes, {
              zoomLevel: 1.2,
              smoothing: 0.4
            });
            if (keyframes.length > 0) {
              setAutoZoomKeyframes(keyframes);
              setAutoZoomEnabled(true);
            }
          }
        },
        onError: (err) => {
          console.error(err);
          setIsScreenRecording(false);
          alert(err);
        }
      });
    }
  };

  return (
    <aside className="w-72 bg-[#0a0a0a] border-r border-white/10 flex flex-col shrink-0 h-full overflow-y-auto z-10">

      {/* Screen Record Button */}
      <div className="p-5 border-b border-white/5 flex flex-col gap-3">
        <button
          onClick={handleRecordToggle}
          className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold transition-all ${isScreenRecording
              ? "bg-red-500/10 border border-red-500/30 text-red-500 hover:bg-red-500/20"
              : "bg-purple-600 hover:bg-purple-500 text-white shadow-[0_0_15px_rgba(168,85,247,0.4)]"
            }`}
        >
          {isScreenRecording ? (
            <>
              <SquareSquare className="w-4 h-4 fill-current" />
              Stop Recording ({formatTime(screenRecordElapsed)})
            </>
          ) : (
            <>
              <Video className="w-4 h-4" />
              Record Screen
            </>
          )}
        </button>
      </div>

      {/* Video Playback Controls */}
      {isVideo && (
        <div className="p-5 border-b border-white/5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-semibold text-white/50 uppercase tracking-wider">Video Controls</h2>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-medium text-white/30 uppercase bg-white/5 px-2 py-1 rounded-md">
                Video
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={() => setVideoPlaying(!videoPlaying)}
              className={`flex items-center justify-center w-10 h-10 rounded-xl border transition-all ${videoPlaying
                  ? "bg-white/10 border-white/20 text-white"
                  : "bg-white text-black border-white shadow-[0_0_12px_rgba(255,255,255,0.25)]"
                }`}
              title={videoPlaying ? "Pause" : "Play"}
            >
              {videoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              onClick={() => setVideoMuted(!videoMuted)}
              className={`flex items-center justify-center w-10 h-10 rounded-xl border transition-all ${videoMuted
                  ? "bg-transparent border-white/10 text-white/40 hover:bg-white/5 hover:text-white/70"
                  : "bg-white/10 border-white/20 text-white"
                }`}
              title={videoMuted ? "Unmute" : "Mute"}
            >
              {videoMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setVideoLoop(!videoLoop)}
              className={`flex items-center justify-center w-10 h-10 rounded-xl border transition-all ${videoLoop
                  ? "bg-white/10 border-white/20 text-white"
                  : "bg-transparent border-white/10 text-white/40 hover:bg-white/5 hover:text-white/70"
                }`}
              title={videoLoop ? "Loop On" : "Loop Off"}
            >
              <Repeat className="w-4 h-4" />
            </button>
          </div>

          {/* Auto Zoom Toggle */}
          <div className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/10">
            <div className="flex items-center gap-2">
              <ZoomIn className="w-4 h-4 text-white/70" />
              <span className="text-sm font-medium text-white/80">Auto Zoom</span>
            </div>
            <button
              onClick={() => setAutoZoomEnabled(!autoZoomEnabled)}
              className={`w-10 h-5 rounded-full p-0.5 transition-colors ${autoZoomEnabled ? 'bg-purple-500' : 'bg-white/20'
                }`}
            >
              <div className={`w-4 h-4 rounded-full bg-white transition-transform ${autoZoomEnabled ? 'translate-x-5' : 'translate-x-0'
                }`} />
            </button>
          </div>
        </div>
      )}

      <div className="p-5 border-b border-white/5">
        <h2 className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-4">Layout</h2>

        {/* Aspect Ratio */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-white/80">Aspect Ratio</label>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {aspectRatios.map((ratio) => {
              const isDisabled = isVideo && ratio.id !== 'auto';
              return (
                <button
                  key={ratio.id}
                  onClick={() => setAspectRatio(ratio.id)}
                  disabled={isDisabled}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${aspectRatio === ratio.id
                      ? "bg-white text-black"
                      : isDisabled
                        ? "bg-white/5 text-white/20 cursor-not-allowed"
                        : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
                    }`}
                >
                  {ratio.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Padding Slider */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-white/80">Padding</label>
            <span className="text-xs text-white/50">{padding}px</span>
          </div>
          <input
            type="range"
            min="0" max="120" step="4"
            value={padding}
            onChange={(e) => setPadding(Number(e.target.value))}
            className="w-full accent-white h-1 bg-white/20 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* Shadow Slider */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-white/80">Shadow Blur</label>
            <span className="text-xs text-white/50">{shadow}px</span>
          </div>
          <input
            type="range"
            min="0" max="100"
            value={shadow}
            onChange={(e) => setShadow(Number(e.target.value))}
            className="w-full accent-white h-1 bg-white/20 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* Border Radius */}
        <div className="mb-2">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-white/80">Roundness</label>
            <span className="text-xs text-white/50">{rounded}px</span>
          </div>
          <input
            type="range"
            min="0" max="40"
            value={rounded}
            onChange={(e) => setRounded(Number(e.target.value))}
            className="w-full accent-white h-1 bg-white/20 rounded-lg appearance-none cursor-pointer"
          />
        </div>
      </div>

      {/* Browser Frame */}
      <div className="p-5 border-b border-white/5">
        <h2 className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-4">Browser Frame</h2>
        <div className="grid grid-cols-2 gap-2">
          {frames.map((frame) => {
            const Icon = frame.icon;
            const isActive = browserFrame === frame.id;
            return (
              <button
                key={frame.id}
                onClick={() => {
                  setBrowserFrame(frame.id);
                }}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border text-xs font-medium transition-all ${isActive
                    ? "bg-white/10 border-white/30 text-white"
                    : "bg-transparent border-transparent text-white/50 hover:bg-white/5 hover:text-white/80"
                  }`}
              >
                <Icon className="w-5 h-5" />
                {frame.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Device Mockups */}
      <div className="p-5 border-b border-white/5">
        <h2 className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-4">Device Mockup</h2>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: "none" as DeviceMockup, label: "None", icon: Square },
            { id: "iphone" as DeviceMockup, label: "iPhone", icon: Smartphone },
            { id: "ipad" as DeviceMockup, label: "iPad", icon: Tablet },
            { id: "two-iphones" as DeviceMockup, label: "2 iPhones", icon: Layers },
          ].map((mockup) => {
            const Icon = mockup.icon;
            const isActive = deviceMockup === mockup.id;
            return (
              <button
                key={mockup.id}
                onClick={() => {
                  setDeviceMockup(mockup.id);
                }}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border text-xs font-medium transition-all ${isActive
                    ? "bg-white/10 border-white/30 text-white"
                    : "bg-transparent border-transparent text-white/50 hover:bg-white/5 hover:text-white/80"
                  }`}
              >
                <Icon className="w-5 h-5" />
                {mockup.label}
              </button>
            );
          })}
        </div>
      </div>

    </aside>
  );
}
