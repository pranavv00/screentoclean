"use client";

import { useEditorStore } from "@/store/useEditorStore";
import { useCallback, useRef, useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import Timeline from "./Timeline";
import CaptionOverlay from "./CaptionOverlay";
import { zoomAt } from "@/lib/clip";
import Viewport from "./Viewport";
import { UploadCloud, ZoomIn } from "lucide-react";
import { generateMotionZoomKeyframes, zoomToTransform } from "@/lib/autoZoom";
import {
  DEVICE_ASPECT,
  FRAME_FONT,
  WATERMARK_FONT,
  WATERMARK_MARGIN,
  bezelColors,
  canvasBoxStyle,
  drawnDevice,
  headlineFont,
  layoutHeadline,
  frameColors,
  frameKind,
  isTilted,
  logoBox,
  shadowColor,
  tiltCss,
} from "@/lib/composition";

export default function CanvasArea({
  image,
  preview,
  sample,
}: {
  image: string | null;
  preview: boolean;
  sample: () => void;
}) {
  const {
    clip,
    isVideo,
    setImage,
    padding,
    shadow,
    rounded,
    backgroundType,
    backgroundValue,
    browserFrame: frameStyle,
    aspectRatio,
    watermark,
    border,
    shadowStyle,
    transform,
    tilt,
    logo,
    backgroundBlur,
    frameTitle,
    videoPlaying,
    videoMuted,
    videoLoop,
    autoZoomEnabled,
    autoZoomKeyframes,
    setAutoZoomKeyframes,
    autoZoomLevel,
    isAnalyzingZoom,
    setIsAnalyzingZoom,
    deviceMockup,
    deviceBezel,
    headline,
  } = useEditorStore();
  const bezel = bezelColors(deviceBezel);
  const device = drawnDevice(deviceMockup);

  const tilted = deviceMockup === "none" && isTilted(tilt);
  const tiltTransform = tilted ? tiltCss(tilt) : "";
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0, padding: 0 });
  useEffect(() => {
    const preview = previewRef.current;
    if (!preview) return;
    const observer = new ResizeObserver(() =>
      setCanvasSize({
        width: preview.offsetWidth,
        height: preview.offsetHeight,
        padding: parseFloat(getComputedStyle(preview).paddingLeft) || 0,
      }),
    );
    observer.observe(preview);
    return () => observer.disconnect();
  }, [image]);

  const [error, setError] = useState("");
  const importing = useRef(0);
  const onDrop = useCallback(
    async (files: File[]) => {
      const file = files[0];
      const current = ++importing.current;
      const state = useEditorStore.getState();
      if (state.isRecording || state.isScreenRecording) {
        setError("Finish recording or exporting before importing media.");
        return;
      }
      if (!file || !/^(image\/(png|jpeg|webp|gif|avif|bmp)|video\/(webm|mp4|quicktime))$/.test(file.type)) {
        setError("Choose a single PNG, JPG, WebP, GIF, AVIF, BMP, MP4, MOV or WebM file.");
        return;
      }
      const url = URL.createObjectURL(file);
      const video = file.type.startsWith("video/");
      try {
        if (video) {
          const probe = document.createElement("video");
          await new Promise<void>((resolve, reject) => {
            probe.onloadeddata = () => resolve();
            probe.onerror = reject;
            probe.src = url;
            probe.load();
          });
          probe.removeAttribute("src");
          probe.load();
        } else {
          const probe = new Image();
          probe.src = url;
          await probe.decode();
        }
        const latest = useEditorStore.getState();
        if (
          current !== importing.current ||
          latest.image !== state.image ||
          latest.isScreenRecording ||
          latest.isRecording
        ) {
          URL.revokeObjectURL(url);
          return;
        }
        setError("");
        setImage(url, video);
      } catch {
        URL.revokeObjectURL(url);
        if (current === importing.current)
          setError("This browser could not open the file. Try a PNG or a compatible MP4.");
      }
    },
    [setImage],
  );

  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (
        document.querySelector("dialog[open]") ||
        event.target instanceof HTMLInputElement ||
        !event.clipboardData?.files.length
      )
        return;
      event.preventDefault();
      void onDrop(Array.from(event.clipboardData.files));
    };
    window.addEventListener("paste", paste);
    return () => {
      importing.current = -1;
      window.removeEventListener("paste", paste);
    };
  }, [onDrop]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true,
    accept: {
      "image/*": [],
      "video/mp4": [".mp4"],
      "video/quicktime": [".mov"],
      "video/webm": [".webm"],
    },
    multiple: false,
  });

  const [source, setSource] = useState({ url: "", width: 0, height: 0 });
  useEffect(() => {
    if (!image || !isVideo || useEditorStore.getState().autoZoomKeyframes.length) return;
    const analyzer = document.createElement("video");
    const controller = new AbortController();
    const { signal } = controller;
    analyzer.muted = true;
    analyzer.onloadeddata = async () => {
      setIsAnalyzingZoom(true);
      try {
        const keyframes = await generateMotionZoomKeyframes(analyzer, {
          zoomLevel: autoZoomLevel,
          sampleIntervalMs: 250,
          signal,
        });
        if (!signal.aborted) {
          setAutoZoomKeyframes(keyframes);
          useEditorStore.getState().setAutoZoomEnabled(keyframes.length > 1);
        }
      } catch {
        if (!signal.aborted) setError("Motion analysis unavailable. You can still export without zoom.");
      } finally {
        if (!signal.aborted) setIsAnalyzingZoom(false);
      }
    };
    analyzer.src = image;
    analyzer.load();
    return () => {
      controller.abort();
      analyzer.onloadeddata = null;
      analyzer.removeAttribute("src");
      analyzer.load();
    };
  }, [isVideo, image, autoZoomLevel, setIsAnalyzingZoom, setAutoZoomKeyframes]);

  useEffect(() => {
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container || !isVideo) return;
    let frame = 0;
    const draw = () => {
      const zoom = zoomAt(clip, autoZoomEnabled ? autoZoomKeyframes : undefined, video.currentTime);
      // The zoom applies inside the card's plane, before the tilt, as in the export.
      container.style.transform = [tiltTransform, zoom && zoomToTransform(zoom)].filter(Boolean).join(" ") || "none";
      if (zoom && videoPlaying) frame = requestAnimationFrame(draw);
    };
    const seek = () => {
      cancelAnimationFrame(frame);
      draw();
    };
    draw();
    video.addEventListener("seeked", seek);
    return () => {
      video.removeEventListener("seeked", seek);
      cancelAnimationFrame(frame);
    };
  }, [autoZoomEnabled, autoZoomKeyframes, isVideo, image, deviceMockup, clip, videoPlaying, tiltTransform]);

  const browserFrame = frameKind(frameStyle);
  const palette = frameColors(frameStyle);
  // Calculate dynamic background style
  // The export keeps alpha for transparent and image backgrounds, so the preview shows a checkerboard under both.
  const bgStyle =
    backgroundType === "transparent" || backgroundType === "image"
      ? { background: "repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0 / 20px 20px" }
      : { background: backgroundValue };
  const titleBar = frameTitle.trim() && (
    <span
      className="absolute inset-x-0 top-0 mx-auto h-8 w-1/2 truncate text-center leading-8 pointer-events-none"
      style={{
        font: `500 12px ${FRAME_FONT}`,
        lineHeight: "32px",
        color: palette.text,
      }}
    >
      {frameTitle}
    </span>
  );
  const watermarkStyle: React.CSSProperties | null = watermark?.text.trim()
    ? {
        position: "absolute",
        zIndex: 30,
        whiteSpace: "nowrap",
        pointerEvents: "none",
        lineHeight: 1,
        font: `600 ${watermark.size}px ${WATERMARK_FONT}`,
        color: watermark.color,
        ...(watermark.position[0] === "t" ? { top: WATERMARK_MARGIN } : { bottom: WATERMARK_MARGIN }),
        ...(watermark.position[1] === "l"
          ? { left: WATERMARK_MARGIN }
          : watermark.position[1] === "r"
            ? { right: WATERMARK_MARGIN }
            : { left: "50%", transform: "translateX(-50%)" }),
      }
    : null;
  const header = browserFrame === "arc" ? 40 : browserFrame === "none" ? 0 : 32;
  const headlineLayout = image ? layoutHeadline(headline, canvasSize.width, canvasSize.padding) : null;
  const box = image
    ? canvasBoxStyle(
        aspectRatio,
        deviceMockup,
        padding,
        header,
        source.url === image ? source : null,
        headline && headlineLayout && { position: headline.position, band: headlineLayout.band },
      )
    : { padding: "0px", width: "100%", height: "100%" };

  const getDeviceStyles = (): React.CSSProperties => {
    if (deviceMockup === "iphone" || deviceMockup === "ipad") {
      // CSS form of fitAspect over #screenshot-preview's content box, so the export draws the same device box.
      const aspect = DEVICE_ASPECT[deviceMockup];
      return {
        aspectRatio: `${aspect}`,
        width: `min(100cqw, 100cqh * ${aspect})`,
        height: "auto",
        border: `${deviceMockup === "iphone" ? 10 : 18}px solid ${bezel.body}`,
        borderRadius: deviceMockup === "iphone" ? "36px" : "20px",
        backgroundColor: "#000",
        boxSizing: "border-box",
      };
    }
    if (deviceMockup === "two-iphones") {
      return {
        aspectRatio: "16/9",
        width: "100%",
        height: "100%",
        background: "transparent",
      };
    }
    return {
      borderRadius: `${rounded}px`,
      backgroundColor: aspectRatio !== "auto" || browserFrame !== "none" ? "#1a1a1a" : "transparent",
      width: "100%",
      height: "100%",
      maxWidth: "100%",
      maxHeight: "100%",
      display: "flex",
      flexDirection: "column",
    };
  };

  const isMockup = deviceMockup !== "none";
  const imageClass = `block min-h-0 ${
    isMockup
      ? "w-full h-full object-cover"
      : aspectRatio !== "auto"
        ? "w-full flex-1 object-cover"
        : "w-full flex-1 object-contain"
  }`;

  useEffect(() => {
    const videos = containerRef.current?.querySelectorAll("video");
    videos?.forEach((video) => {
      video.muted = video !== videoRef.current || videoMuted;
      video.loop = videoLoop;
      if (videoPlaying && video.paused) {
        video.play().catch((error) => {
          if (error.name !== "AbortError" && video.isConnected) {
            useEditorStore.getState().setVideoPlaying(false);
            setError("Playback blocked. Press Play or try a different clip.");
          }
        });
      } else if (!videoPlaying) video.pause();
    });
  }, [videoPlaying, videoMuted, videoLoop, image, deviceMockup]);

  return (
    <div
      {...getRootProps()}
      onLoadCapture={(event) => {
        const target = event.target;
        if (target instanceof HTMLImageElement && image && target.closest("#screenshot-preview")) {
          setSource({
            url: image,
            width: target.naturalWidth,
            height: target.naturalHeight,
          });
        }
      }}
      onLoadedMetadataCapture={(event) => {
        const target = event.target;
        if (target instanceof HTMLVideoElement && image) {
          setSource({
            url: image,
            width: target.videoWidth,
            height: target.videoHeight,
          });
        }
      }}
      className="stage"
      data-drag={isDragActive}
    >
      <input {...getInputProps({ id: "media-file", "aria-label": "Media file" })} />
      {error && (
        <div role="alert" className="absolute z-20 top-2 bg-panel rounded-lg p-3 shadow-lg">
          {error} <button onClick={() => setError("")}>Dismiss</button>
        </div>
      )}
      {isAnalyzingZoom && (
        <div className="absolute top-4 right-4 z-50 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 flex items-center gap-3">
          <ZoomIn className="w-4 h-4 text-purple-400 animate-pulse" />
          <span className="text-xs font-medium text-white/80">Analyzing motion...</span>
        </div>
      )}

      <Viewport key={image} image={image} compare={!isVideo} preview={preview} replace={open}>
        <div
          id="screenshot-preview"
          ref={previewRef}
          className="relative grid place-items-center shrink-0 overflow-hidden"
          style={{
            ...bgStyle,
            ...box,
            // Device mockups size themselves against this box's content area.
            ...(isMockup && { containerType: "size" }),
          }}
        >
          {backgroundType === "image" && (
            <div
              aria-hidden
              data-testid="background-image"
              className="absolute pointer-events-none"
              style={{
                inset: -2 * backgroundBlur,
                backgroundImage: `url("${backgroundValue}")`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                filter: backgroundBlur ? `blur(${backgroundBlur}px)` : undefined,
              }}
            />
          )}
          {image && logo && (
            <div
              role="img"
              aria-label="Brand logo"
              data-testid="brand-logo"
              className="absolute pointer-events-none"
              style={{
                zIndex: 29,
                ...(({ x, y, width, height }) => ({ left: x, top: y, width, height }))(
                  logoBox(logo, canvasSize, 1),
                ),
                opacity: logo.opacity,
                background: `url("${logo.src}") center / 100% 100% no-repeat`,
              }}
            />
          )}
          {headline && headlineLayout && (
            <div
              data-testid="headline"
              className="absolute pointer-events-none"
              style={{
                zIndex: 28,
                left: canvasSize.padding,
                width: headlineLayout.width,
                [headline.position]: canvasSize.padding,
                color: headline.color,
                textAlign: headline.align,
              }}
            >
              {headlineLayout.lines.map((line, index) => (
                <div
                  key={index}
                  style={{
                    whiteSpace: "pre",
                    font: headlineFont(line.weight, line.size),
                    height: line.height,
                    lineHeight: `${line.height}px`,
                  }}
                >
                  {line.text}
                </div>
              ))}
            </div>
          )}
          {image && watermarkStyle && (
            <span data-testid="watermark" style={watermarkStyle}>
              {watermark?.text}
            </span>
          )}
          {!image ? (
            <div className="stage-empty">
              <button onClick={open}>
                <UploadCloud size={36} className="text-accent mb-2" />
                {isDragActive ? "Drop to import" : "Drag & drop a screenshot or video"}
                <small>Click to browse or paste with ⌘ / Ctrl + V</small>
              </button>
              <button
                className="rounded-md bg-accent text-white text-xs px-4 py-2 font-medium"
                onClick={() => sample()}
              >
                Try a sample project
              </button>
            </div>
          ) : deviceMockup === "two-iphones" ? (
            <div
              ref={containerRef}
              className={`relative flex items-center justify-center w-full h-full overflow-visible`}
              style={{
                transformStyle: "preserve-3d",
                ...getDeviceStyles(),
              }}
            >
              {/* Back phone */}
              <div
                className="absolute h-[90%] aspect-[9/19] rounded-[36px] border-[8px] bg-black overflow-hidden transition-all duration-500 origin-center translate-x-[-55%] translate-y-[4%] scale-[0.88] opacity-80"
                style={{
                  borderColor: bezel.body,
                  boxShadow: `0px ${shadowStyle.offsetY / 2}px ${shadow / 2}px ${shadowColor(shadowStyle)}`,
                }}
              >
                {/* Notch */}
                <div className="absolute top-0 inset-x-0 h-4 flex justify-center z-20 pointer-events-none">
                  <div className="w-[35%] h-full bg-black rounded-b-xl" />
                </div>
                {/* Home indicator */}
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1/3 h-0.5 bg-white/30 rounded-full z-20" />
                {/* Video or Image */}
                {isVideo ? (
                  <video
                    ref={videoRef}
                    src={image}
                    muted={videoMuted}
                    loop={videoLoop}
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={image} alt="Back iPhone screen" className="w-full h-full object-cover" />
                )}
              </div>

              {/* Front phone */}
              <div
                className="absolute h-[90%] aspect-[9/19] rounded-[36px] border-[8px] bg-black overflow-hidden transition-all duration-500 origin-center translate-x-[55%] translate-y-[-4%] scale-[1] z-10"
                style={{
                  borderColor: bezel.body,
                  boxShadow: `0px ${shadowStyle.offsetY}px ${shadow}px ${shadowColor(shadowStyle)}`,
                }}
              >
                {/* Notch */}
                <div className="absolute top-0 inset-x-0 h-4 flex justify-center z-20 pointer-events-none">
                  <div className="w-[35%] h-full bg-black rounded-b-xl" />
                </div>
                {/* Home indicator */}
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1/3 h-0.5 bg-white/30 rounded-full z-20" />
                {/* Video or Image */}
                {isVideo ? (
                  <video
                    src={image}
                    muted
                    loop={videoLoop}
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={image} alt="Front iPhone screen" className="w-full h-full object-cover" />
                )}
              </div>
            </div>
          ) : device ? (
            <div
              ref={containerRef}
              data-testid="device-mockup"
              className="relative"
              style={{
                aspectRatio: `${device.aspect}`,
                width: `min(100cqw, 100cqh * ${device.aspect})`,
                containerType: "inline-size",
              }}
            >
              {[...device.parts, { ...device.screen, fill: "screen" as const }, ...device.over].map((part, index) => {
                const unit = (value: number) => `calc(${value} * 100cqw)`;
                const body = part.fill === "body";
                return (
                  <div
                    key={index}
                    className="absolute overflow-hidden"
                    style={{
                      left: unit(part.x),
                      top: unit(part.y),
                      width: unit(part.w),
                      height: unit(part.h),
                      borderRadius: unit(part.r),
                      zIndex: part.fill === "screen" ? 1 : index < device.parts.length ? 0 : 2,
                      background: part.fill === "screen" ? "#000" : bezel[part.fill],
                      boxShadow: body ? `0px ${shadowStyle.offsetY}px ${shadow}px ${shadowColor(shadowStyle)}` : undefined,
                    }}
                  >
                    {part.fill === "screen" &&
                      (isVideo ? (
                        <video
                          ref={videoRef}
                          src={image}
                          muted={videoMuted}
                          loop={videoLoop}
                          playsInline
                          className="block w-full h-full object-cover"
                        />
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={image} alt="Uploaded screenshot" className="block w-full h-full object-cover" />
                      ))}
                  </div>
                );
              })}
            </div>
          ) : (
            <TiltShadow
              filter={
                tilted && (shadow > 0 || shadowStyle.offsetY !== 0)
                  ? `drop-shadow(0px ${shadowStyle.offsetY}px ${shadow / 2}px ${shadowColor(shadowStyle)})`
                  : tilted
                    ? "none"
                    : undefined
              }
            >
            <div
              ref={containerRef}
              data-testid="screenshot-card"
              className={`relative will-change-transform`}
              style={{
                boxShadow: tilted ? undefined : `0px ${shadowStyle.offsetY}px ${shadow}px ${shadowColor(shadowStyle)}`,
                overflow: "hidden",
                maxWidth: "100%",
                ...getDeviceStyles(),
                ...(deviceMockup === "none" && {
                  // Matches drawScene: offset in % of canvas, rotate and scale about the card centre.
                  translate: `${(transform.x / 100) * canvasSize.width}px ${(transform.y / 100) * canvasSize.height}px`,
                  rotate: `${transform.rotate}deg`,
                  scale: `${transform.scale}`,
                  // Applied before translate, rotate and scale, like projectCardPoint.
                  ...(tilted && !isVideo && { transform: tiltTransform }),
                }),
              }}
            >
              {deviceMockup === "iphone" && (
                <>
                  <div className="absolute top-0 inset-x-0 h-5 flex justify-center z-20 pointer-events-none">
                    <div className="w-[30%] h-full bg-black rounded-b-xl" />
                  </div>
                  <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[35%] h-0.5 bg-white/40 rounded-full z-20" />
                </>
              )}
              {deviceMockup === "ipad" && (
                <>
                  <div className="absolute top-0 inset-x-0 h-4 flex justify-center items-center z-20 pointer-events-none">
                    <div className="w-1.5 h-1.5 bg-black border border-white/5 rounded-full" />
                  </div>
                  <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[25%] h-0.5 bg-white/30 rounded-full z-20" />
                </>
              )}
              {deviceMockup === "none" && border.width > 0 && (
                <div
                  data-testid="screenshot-border"
                  className="absolute inset-0 z-20 pointer-events-none"
                  style={{
                    border: `${border.width}px solid ${border.color}`,
                    borderRadius: `${rounded}px`,
                  }}
                />
              )}
              {deviceMockup === "none" && browserFrame === "mac" && (
                <div
                  className="relative h-8 flex items-center px-4 gap-2 border-b border-black/20 shrink-0 w-full"
                  style={{ background: palette.bar }}
                >
                  {titleBar}
                  <div className="w-3 h-3 rounded-full bg-[#ff5f56]" />
                  <div className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
                  <div className="w-3 h-3 rounded-full bg-[#27c93f]" />
                </div>
              )}
              {deviceMockup === "none" && browserFrame === "windows" && (
                <div
                  className="relative h-8 flex items-center justify-end px-4 gap-4 border-b border-white/10 shrink-0 w-full z-10"
                  style={{ background: palette.bar, color: palette.icon }}
                >
                  {titleBar}
                  <div className="w-3 h-[1px] bg-current opacity-60" />
                  <div className="w-3 h-3 border border-current opacity-60" />
                  <div className="relative w-3 h-3 opacity-60">
                    <div className="absolute top-1/2 left-0 w-3 h-[1px] bg-current rotate-45" />
                    <div className="absolute top-1/2 left-0 w-3 h-[1px] bg-current -rotate-45" />
                  </div>
                </div>
              )}
              {deviceMockup === "none" && browserFrame === "arc" && (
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
              {isVideo ? (
                <video
                  ref={videoRef}
                  src={image}
                  muted={videoMuted}
                  loop={videoLoop}
                  playsInline
                  className={imageClass}
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={image} alt="Uploaded screenshot" className={imageClass} />
              )}
            </div>
            </TiltShadow>
          )}
          {isVideo && <CaptionOverlay media={videoRef} />}
        </div>
      </Viewport>
      {isVideo && <Timeline key={`timeline-${image}`} media={videoRef} hidden={preview} />}
    </div>
  );
}

/**
 * While tilted, the shadow is cast by the projected card on the untransformed wrapper, matching the export,
 * which blurs the warped silhouette. `filter` undefined means no tilt: render the card alone.
 */
function TiltShadow({ filter, children }: { filter: string | undefined; children: React.ReactNode }) {
  if (filter === undefined) return children;
  return (
    <div
      data-testid="tilt-shadow"
      className="grid place-items-center w-full h-full min-w-0 min-h-0"
      style={{ filter: filter === "none" ? undefined : filter }}
    >
      {children}
    </div>
  );
}
