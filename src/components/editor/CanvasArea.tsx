"use client";

import { useEditorStore } from "@/store/useEditorStore";
import { useCallback, useRef, useEffect, useState, useMemo } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, ZoomIn } from "lucide-react";
import { generateMotionZoomKeyframes, interpolateZoom, zoomToTransform } from "@/lib/autoZoom";

export default function CanvasArea() {
  const {
    image, isVideo, setImage, padding, shadow, rounded,
    backgroundType, backgroundValue, browserFrame, aspectRatio,
    videoPlaying, videoMuted, videoLoop,
    autoZoomEnabled, autoZoomKeyframes, setAutoZoomKeyframes,
    autoZoomLevel, isAnalyzingZoom, setIsAnalyzingZoom,
    deviceMockup
  } = useEditorStore();

  console.log("CanvasArea Render:", { browserFrame, deviceMockup, aspectRatio, isVideo });

  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      const url = URL.createObjectURL(file);
      const isVideoFile = file.type.startsWith('video/');
      setImage(url, isVideoFile);
    }
  }, [setImage]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': [],
      'video/mp4': ['.mp4'],
      'video/quicktime': ['.mov'],
      'video/webm': ['.webm'],
    },
    multiple: false
  });

  // Sync video playback state from store
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideo) return;

    if (videoPlaying) {
      video.play().catch(() => { });
    } else {
      video.pause();
    }
  }, [videoPlaying, isVideo]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = videoMuted;
  }, [videoMuted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.loop = videoLoop;
  }, [videoLoop]);

  // Auto-play on load and analyze for zoom
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideo) return;

    const handleLoaded = async () => {
      video.muted = true;
      video.loop = true;
      video.play().catch(() => { });
      useEditorStore.getState().setVideoPlaying(true);
      useEditorStore.getState().setVideoMuted(true);
      useEditorStore.getState().setVideoLoop(true);

      // Auto-analyze motion for zoom if we don't have keyframes yet
      if (autoZoomKeyframes.length === 0) {
        setIsAnalyzingZoom(true);
        try {
          const keyframes = await generateMotionZoomKeyframes(video, {
            zoomLevel: autoZoomLevel,
            sampleIntervalMs: 250,
          });
          setAutoZoomKeyframes(keyframes);
        } catch (err) {
          console.error("Zoom analysis failed", err);
        } finally {
          setIsAnalyzingZoom(false);
          // Auto-enable zoom after analysis if keyframes were found
          if (useEditorStore.getState().autoZoomKeyframes.length > 1) {
            useEditorStore.getState().setAutoZoomEnabled(true);
          }
        }
      }
    };

    video.addEventListener('loadeddata', handleLoaded);
    return () => video.removeEventListener('loadeddata', handleLoaded);
  }, [isVideo, image, autoZoomKeyframes.length, autoZoomLevel, setIsAnalyzingZoom, setAutoZoomKeyframes]);

  // Smooth breathing zoom state — persists across frames for EMA smoothing
  const smoothZoomRef = useRef({ centerX: 0.5, centerY: 0.5, scale: 1.0 });
  const prevTimeRef = useRef(0);

  // Handle continuous zoom transform with smooth breathing effect
  useEffect(() => {
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container || !isVideo) return;

    // Reset smooth zoom state when keyframes change
    smoothZoomRef.current = { centerX: 0.5, centerY: 0.5, scale: 1.0 };
    prevTimeRef.current = 0;

    let animationId: number;
    let lastRafTime = 0;

    const renderLoop = (rafTime: number) => {
      // Calculate real delta time for frame-rate independent smoothing
      const dtSec = lastRafTime === 0 ? 0.016 : Math.min((rafTime - lastRafTime) / 1000, 0.1);
      lastRafTime = rafTime;

      if (autoZoomEnabled && autoZoomKeyframes.length > 0) {
        const targetZoom = interpolateZoom(autoZoomKeyframes, video.currentTime);
        const sz = smoothZoomRef.current;

        // Dead-zone: skip tiny updates to prevent micro-jittering
        const dCx = Math.abs(targetZoom.centerX - sz.centerX);
        const dCy = Math.abs(targetZoom.centerY - sz.centerY);
        const dScale = Math.abs(targetZoom.scale - sz.scale);
        const shouldUpdate = dCx > 0.02 || dCy > 0.02 || dScale > 0.005;

        // Gentle EMA factor — lower = smoother/breathier (1.8 ≈ ~550ms settle time)
        const breathFactor = 1 - Math.exp(-1.8 * dtSec);

        if (shouldUpdate) {
          sz.centerX += (targetZoom.centerX - sz.centerX) * breathFactor;
          sz.centerY += (targetZoom.centerY - sz.centerY) * breathFactor;
          sz.scale += (targetZoom.scale - sz.scale) * breathFactor;
        }

        if (useEditorStore.getState().animationStyle !== '3d-tilt') {
          container.style.transform = zoomToTransform(sz);
          container.style.transformOrigin = 'center center';
        }
      } else if (useEditorStore.getState().animationStyle !== '3d-tilt') {
        // Smoothly ease back to no-zoom
        const sz = smoothZoomRef.current;
        const breathFactor = 1 - Math.exp(-1.8 * dtSec);
        sz.centerX += (0.5 - sz.centerX) * breathFactor;
        sz.centerY += (0.5 - sz.centerY) * breathFactor;
        sz.scale += (1.0 - sz.scale) * breathFactor;

        if (Math.abs(sz.scale - 1.0) < 0.001) {
          container.style.transform = 'none';
        } else {
          container.style.transform = zoomToTransform(sz);
          container.style.transformOrigin = 'center center';
        }
      }
      animationId = requestAnimationFrame(renderLoop);
    };

    animationId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(animationId);
  }, [autoZoomEnabled, autoZoomKeyframes, isVideo]);

  // Calculate dynamic background style
  const bgStyle = backgroundType === 'transparent'
    ? { backgroundImage: 'url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAMUlEQVQ4T2NkYNgGwEg9AMMD//9Hw3gwL0Z0RzAwMDBwMCK4oY0B0QwY0QwY0YwYCwAAyJg1M4o5oGAAAAAElFTkSuQmCC")' }
    : { background: backgroundValue };

  const hasMockup = deviceMockup !== 'none';
  const aspectRatioStyles = (aspectRatio !== 'auto' || hasMockup) ? {
    aspectRatio: aspectRatio !== 'auto' ? aspectRatio : '16/9',
    width: '100%',
    maxWidth: '800px',
    maxHeight: '100%',
  } : {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };


  const getDeviceStyles = (): React.CSSProperties => {
    if (deviceMockup === 'iphone') {
      return {
        aspectRatio: '9/19',
        height: '100%',
        maxHeight: '100%',
        maxWidth: '100%',
        border: '10px solid #16161a',
        borderRadius: '36px',
        backgroundColor: '#000',
        boxSizing: 'border-box',
        width: 'auto',
      };
    }
    if (deviceMockup === 'ipad') {
      return {
        aspectRatio: '3/4',
        height: '100%',
        maxHeight: '100%',
        maxWidth: '100%',
        border: '18px solid #1e1e24',
        borderRadius: '20px',
        backgroundColor: '#000',
        boxSizing: 'border-box',
        width: 'auto',
      };
    }
    if (deviceMockup === 'two-iphones') {
      return {
        aspectRatio: '16/9',
        width: '100%',
        height: '100%',
        background: 'transparent',
      };
    }
    return {
      borderRadius: `${rounded}px`,
      backgroundColor: (aspectRatio !== 'auto' || browserFrame !== 'none') ? '#1a1a1a' : 'transparent',
      width: aspectRatio !== 'auto' ? '100%' : 'auto',
      height: aspectRatio !== 'auto' ? '100%' : 'auto',
      maxWidth: '100%',
      maxHeight: '100%',
      display: 'flex',
      flexDirection: 'column',
    };
  };

  const isMockup = deviceMockup !== 'none';
  const imageClass = `block min-h-0 ${isMockup
      ? 'w-full h-full object-cover'
      : (aspectRatio !== 'auto' ? 'w-full flex-1 object-cover' : 'max-w-full max-h-[70vh] w-auto h-auto object-contain mx-auto')
    }`;

  // Synchronize playback of all video elements on canvas
  useEffect(() => {
    const videos = containerRef.current?.querySelectorAll('video');
    if (!videos || videos.length === 0) {
      const video = videoRef.current;
      if (video && isVideo) {
        if (videoPlaying) video.play().catch(() => { });
        else video.pause();
      }
      return;
    }
    videos.forEach(video => {
      if (videoPlaying) {
        video.play().catch(() => { });
      } else {
        video.pause();
      }
    });
  }, [videoPlaying, isVideo, image, deviceMockup]);

  useEffect(() => {
    const videos = containerRef.current?.querySelectorAll('video');
    if (!videos || videos.length === 0) {
      const video = videoRef.current;
      if (video) video.muted = videoMuted;
      return;
    }
    videos.forEach(v => {
      v.muted = videoMuted;
    });
  }, [videoMuted, image, deviceMockup]);

  useEffect(() => {
    const videos = containerRef.current?.querySelectorAll('video');
    if (!videos || videos.length === 0) {
      const video = videoRef.current;
      if (video) video.loop = videoLoop;
      return;
    }
    videos.forEach(v => {
      v.loop = videoLoop;
    });
  }, [videoLoop, image, deviceMockup]);

  return (
    <div className="flex-1 bg-[#111] relative overflow-hidden flex items-center justify-center p-8 z-0">
      {isAnalyzingZoom && (
        <div className="absolute top-4 right-4 z-50 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 flex items-center gap-3">
          <ZoomIn className="w-4 h-4 text-purple-400 animate-pulse" />
          <span className="text-xs font-medium text-white/80">Analyzing motion...</span>
        </div>
      )}

      {/* Visual Preview (HTML-based for now) */}
      <div
        id="screenshot-preview"
        className="relative grid place-items-center transition-all duration-300 ease-out shrink-0 overflow-hidden"
        style={{
          ...bgStyle,
          padding: `${padding}px`,
          ...aspectRatioStyles
        }}
      >
        {deviceMockup === 'two-iphones' ? (
          <div
            ref={containerRef}
            className={`relative flex items-center justify-center w-full h-full overflow-visible`}
            style={{
              transformStyle: "preserve-3d",
              ...getDeviceStyles()
            }}
          >
            {/* Back phone */}
            <div
              className="absolute h-[90%] aspect-[9/19] rounded-[36px] border-[8px] border-[#16161a] bg-black overflow-hidden transition-all duration-500 origin-center translate-x-[-55%] translate-y-[4%] scale-[0.88] opacity-80"
              style={{
                boxShadow: `0px 10px ${shadow / 2}px rgba(0,0,0,0.5)`,
              }}
            >
              {/* Notch */}
              <div className="absolute top-0 inset-x-0 h-4 flex justify-center z-20 pointer-events-none">
                <div className="w-[35%] h-full bg-black rounded-b-xl" />
              </div>
              {/* Home indicator */}
              <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1/3 h-0.5 bg-white/30 rounded-full z-20" />
              {/* Video or Image */}
              {!image ? (
                <div
                  {...getRootProps()}
                  className={`w-full h-full flex flex-col items-center justify-center cursor-pointer transition-colors glass bg-white/5 hover:bg-white/10`}
                >
                  <input {...getInputProps()} />
                  <UploadCloud className="w-8 h-8 text-white/50 mb-2" />
                  <p className="text-xs font-medium text-white/80 text-center px-4">Upload Media</p>
                </div>
              ) : isVideo ? (
                <video
                  src={image}
                  muted={videoMuted}
                  loop={videoLoop}
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={image}
                  alt="Back iPhone screen"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {/* Front phone */}
            <div
              className="absolute h-[90%] aspect-[9/19] rounded-[36px] border-[8px] border-[#16161a] bg-black overflow-hidden transition-all duration-500 origin-center translate-x-[55%] translate-y-[-4%] scale-[1] z-10"
              style={{
                boxShadow: `0px 20px ${shadow}px rgba(0,0,0,0.6)`,
              }}
            >
              {/* Notch */}
              <div className="absolute top-0 inset-x-0 h-4 flex justify-center z-20 pointer-events-none">
                <div className="w-[35%] h-full bg-black rounded-b-xl" />
              </div>
              {/* Home indicator */}
              <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1/3 h-0.5 bg-white/30 rounded-full z-20" />
              {/* Video or Image */}
              {!image ? (
                <div
                  {...getRootProps()}
                  className={`w-full h-full flex flex-col items-center justify-center cursor-pointer transition-colors glass bg-white/5 hover:bg-white/10`}
                >
                  <input {...getInputProps()} />
                  <UploadCloud className="w-8 h-8 text-white/50 mb-2" />
                  <p className="text-xs font-medium text-white/80 text-center px-4">Upload Media</p>
                </div>
              ) : isVideo ? (
                <video
                  src={image}
                  muted={videoMuted}
                  loop={videoLoop}
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={image}
                  alt="Front iPhone screen"
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          </div>
        ) : (
          <div
            ref={containerRef}
            className={`relative will-change-transform`}
            style={{
              boxShadow: deviceMockup !== 'none' ? 'none' : `0px 20px ${shadow}px rgba(0,0,0,0.5)`,
              overflow: "hidden",
              maxWidth: "100%",
              ...getDeviceStyles()
            }}
          >
            {deviceMockup === 'iphone' && (
              <>
                <div className="absolute top-0 inset-x-0 h-5 flex justify-center z-20 pointer-events-none">
                  <div className="w-[30%] h-full bg-black rounded-b-xl" />
                </div>
                <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[35%] h-0.5 bg-white/40 rounded-full z-20" />
              </>
            )}
            {deviceMockup === 'ipad' && (
              <>
                <div className="absolute top-0 inset-x-0 h-4 flex justify-center items-center z-20 pointer-events-none">
                  <div className="w-1.5 h-1.5 bg-black border border-white/5 rounded-full" />
                </div>
                <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[25%] h-0.5 bg-white/30 rounded-full z-20" />
              </>
            )}
            {deviceMockup === 'none' && browserFrame === 'mac' && (
              <div className="h-8 bg-[#2d2d2d] flex items-center px-4 gap-2 border-b border-black/20 shrink-0 w-full">
                <div className="w-3 h-3 rounded-full bg-[#ff5f56]" />
                <div className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
                <div className="w-3 h-3 rounded-full bg-[#27c93f]" />
              </div>
            )}
            {deviceMockup === 'none' && browserFrame === 'windows' && (
              <div className="h-8 bg-[#1c1c1c] flex items-center justify-end px-4 gap-4 border-b border-white/10 shrink-0 w-full z-10">
                <div className="w-3 h-[1px] bg-white/60" />
                <div className="w-3 h-3 border border-white/60" />
                <div className="relative w-3 h-3">
                  <div className="absolute top-1/2 left-0 w-3 h-[1px] bg-white/60 rotate-45" />
                  <div className="absolute top-1/2 left-0 w-3 h-[1px] bg-white/60 -rotate-45" />
                </div>
              </div>
            )}
            {deviceMockup === 'none' && browserFrame === 'arc' && (
              <div className="relative shrink-0 w-full h-10 z-10">
                <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-pink-500/20 pointer-events-none" />
                <div className="h-10 border-b border-white/10 bg-[#1a1a1a]/80 backdrop-blur-md flex items-center px-4 relative">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-white/20" />
                    <div className="w-3 h-3 rounded-full bg-white/20" />
                  </div>
                  <div className="mx-auto bg-black/40 border border-white/10 rounded-md h-6 w-1/2 max-w-[200px] flex items-center px-3">
                    <div className="w-2 h-2 rounded-full border border-white/40 mr-2" />
                    <div className="h-1.5 bg-white/20 rounded-full w-16" />
                  </div>
                </div>
              </div>
            )}
            {!image ? (
              <div
                {...getRootProps()}
                className={`w-full flex-1 flex flex-col items-center justify-center cursor-pointer transition-colors glass border-dashed ${aspectRatio === 'auto' && deviceMockup === 'none' ? 'min-h-[300px] min-w-[500px]' : ''
                  } ${isDragActive ? "border-blue-500 bg-blue-500/10" : "border-white/20 hover:border-white/40 hover:bg-white/5"
                  }`}
                style={{
                  borderWidth: deviceMockup !== 'none' ? '0px' : '2px',
                  borderRadius: deviceMockup !== 'none' ? '0px' : undefined
                }}
              >
                <input {...getInputProps()} />
                <UploadCloud className={`text-white/50 ${deviceMockup !== 'none' ? 'w-6 h-6 mb-1' : 'w-10 h-10 mb-4'}`} />
                <p className={`font-medium text-white/80 text-center ${deviceMockup !== 'none' ? 'text-[10px] px-2' : 'text-sm'}`}>
                  {deviceMockup !== 'none' ? 'Drop media' : 'Drag & drop a screenshot or video'}
                </p>
                {deviceMockup === 'none' && (
                  <p className="text-xs text-white/40 mt-2">Supports PNG, JPG, WebP, MP4, MOV, WebM</p>
                )}
              </div>
            ) : isVideo ? (
              <video
                ref={videoRef}
                src={image}
                muted={videoMuted}
                loop={videoLoop}
                playsInline
                className={imageClass}
                id="video-preview"
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={image}
                alt="Uploaded screenshot"
                className={imageClass}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
