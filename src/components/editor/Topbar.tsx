"use client";

import Link from "next/link";
import { ArrowLeft, Download, Copy, Loader2, ChevronDown, Film } from "lucide-react";
import { useEditorStore, ExportFormat } from "@/store/useEditorStore";
import { useState } from "react";
import { exportVideoAsWebm, exportImageAsDataUrl } from "@/lib/videoExport";

export default function Topbar() {
  const {
    image, isVideo, exportFormat, setExportFormat,
    isRecording, setIsRecording, recordingProgress, setRecordingProgress,
    padding, shadow, rounded, backgroundValue, backgroundType, browserFrame,
    deviceMockup, animationStyle, aspectRatio,
    autoZoomEnabled, autoZoomKeyframes
  } = useEditorStore();
  const [isExporting, setIsExporting] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [showFormatDropdown, setShowFormatDropdown] = useState(false);

  const handleExport = async () => {
    if (!image) return alert("Please upload an image or video first.");

    if (isVideo) {
      await handleVideoExport();
      return;
    }

    setIsExporting(true);
    try {
      const previewNode = document.getElementById('screenshot-preview');
      const imgEl = document.querySelector('#screenshot-preview img') as HTMLImageElement;

      if (!previewNode || !imgEl) return alert("Preview element not found.");

      const dataUrl = await exportImageAsDataUrl(imgEl, {
        previewNode,
        background: backgroundValue,
        backgroundType,
        padding,
        rounded,
        shadow,
        browserFrame,
        deviceMockup,
        animationStyle,
        aspectRatio,
      }, exportFormat);

      const link = document.createElement('a');
      link.download = `screentoclean-export.${exportFormat}`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Export failed:", err);
      alert("Failed to export image.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleVideoExport = async () => {
    const videoEl = document.getElementById('video-preview') as HTMLVideoElement;
    const previewNode = document.getElementById('screenshot-preview');
    if (!videoEl || !previewNode) return alert("Video element not found.");

    setIsRecording(true);
    setRecordingProgress(0);

    try {
      // Pause current playback and reset
      videoEl.pause();
      videoEl.currentTime = 0;

      const blob = await exportVideoAsWebm({
        videoElement: videoEl,
        previewNode: previewNode,
        fps: 30,
        onProgress: (p) => setRecordingProgress(p),
        background: backgroundValue,
        backgroundType: backgroundType,
        padding: padding,
        rounded: rounded,
        shadow: shadow,
        browserFrame: browserFrame,
        deviceMockup: deviceMockup,
        animationStyle: animationStyle,
        aspectRatio: aspectRatio,
        autoZoomKeyframes: autoZoomEnabled ? autoZoomKeyframes : undefined,
      });

      // Download the blob with the appropriate extension
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const ext = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('quicktime') ? 'mov' : 'webm';
      link.download = `screentoclean-export.${ext}`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Video export failed:", err);
      alert("Failed to export video. Try a shorter clip.");
    } finally {
      setIsRecording(false);
      setRecordingProgress(0);
    }
  };

  const handleCopy = async () => {
    if (!image) return alert("Please upload an image first.");
    if (isVideo) return alert("Video copy to clipboard is not supported. Use Export instead.");

    setIsCopying(true);
    try {
      const node = document.getElementById('screenshot-preview');
      const imgEl = document.querySelector('#screenshot-preview img') as HTMLImageElement;
      if (!node || !imgEl) return alert("Preview element not found.");

      const dataUrl = await exportImageAsDataUrl(imgEl, {
        previewNode: node,
        background: backgroundValue,
        backgroundType,
        padding,
        rounded,
        shadow,
        browserFrame,
        deviceMockup,
        animationStyle,
        aspectRatio,
      }, 'png');

      const response = await fetch(dataUrl);
      const blob = await response.blob();

      if (blob) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        alert("Copied to clipboard!");
      }
    } catch (err) {
      console.error("Copy failed:", err);
      alert("Failed to copy image.");
    } finally {
      setIsCopying(false);
    }
  };

  return (
    <div className="h-14 border-b border-white/10 bg-[#0a0a0a] px-4 flex items-center justify-between z-20 shrink-0">
      <div className="flex items-center gap-4">
        <Link href="/" className="p-2 hover:bg-white/10 rounded-md transition-colors group">
          <ArrowLeft className="w-4 h-4 text-white/60 group-hover:text-white transition-colors" />
        </Link>
        <div className="font-medium text-sm text-white/90">Untitled Project</div>
        {isVideo && (
          <span className="flex items-center gap-1.5 text-[10px] font-semibold text-purple-300 bg-purple-500/15 px-2.5 py-1 rounded-full border border-purple-500/20">
            <Film className="w-3 h-3" />
            VIDEO
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        {/* Recording Progress Indicator */}
        {isRecording && (
          <div className="flex items-center gap-3 mr-2">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              <span className="text-xs font-medium text-red-400">Recording</span>
            </div>
            <div className="w-32 h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full transition-all duration-300 ease-out"
                style={{ width: `${recordingProgress}%` }}
              />
            </div>
            <span className="text-xs font-mono text-white/50 w-8">{recordingProgress}%</span>
          </div>
        )}

        <button
          onClick={handleCopy}
          disabled={!image || isCopying || isVideo}
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10 rounded-md transition-colors disabled:opacity-50"
          title={isVideo ? "Not available for video" : "Copy to clipboard"}
        >
          {isCopying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Copy className="w-3.5 h-3.5" />}
          {isCopying ? "Copying..." : "Copy"}
        </button>

        <div className="relative flex items-center">
          <div className="flex items-center bg-white text-black rounded-md overflow-visible shadow-[0_0_15px_rgba(255,255,255,0.3)]">
            <button
              onClick={handleExport}
              disabled={!image || isExporting || isRecording}
              className="flex items-center gap-2 pl-4 pr-3 py-1.5 text-xs font-medium hover:bg-white/90 transition-colors disabled:opacity-50 rounded-l-md"
            >
              {(isExporting || isRecording) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {isRecording ? "Recording..." : isExporting ? "Exporting..." : isVideo ? "Export WebM" : "Export"}
            </button>

            {!isVideo && (
              <>
                <div className="w-[1px] h-4 bg-black/20" />
                <div className="relative">
                  <button
                    onClick={() => setShowFormatDropdown(!showFormatDropdown)}
                    className="px-2 py-1.5 hover:bg-white/90 transition-colors rounded-r-md flex items-center"
                  >
                    <span className="text-xs font-bold uppercase mr-1">{exportFormat}</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>

                  {showFormatDropdown && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowFormatDropdown(false)} />
                      <div className="absolute top-full right-0 mt-1 w-24 bg-[#111] border border-white/10 rounded-md overflow-hidden shadow-xl z-50">
                        {(['png', 'jpeg', 'webp'] as ExportFormat[]).map(format => (
                          <button
                            key={format}
                            onClick={() => { setExportFormat(format); setShowFormatDropdown(false); }}
                            className="w-full text-left px-3 py-2 text-xs font-medium text-white hover:bg-white/10 uppercase"
                          >
                            {format}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
