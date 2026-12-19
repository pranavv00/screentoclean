import { useEffect, useRef, type RefObject } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import { drawCaptions } from "@/lib/captions";

/** Draws the captions over the preview with the export's own renderer, so both match. */
export default function CaptionOverlay({ media }: { media: RefObject<HTMLVideoElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stored = useEditorStore((state) => state.clip.captions);
  useEffect(() => {
    const captions = stored ?? [];
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || !captions.length) return;
    let frame = 0;
    let drawn = "";
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const time = media.current?.currentTime ?? 0;
      const ratio = window.devicePixelRatio || 1;
      const width = Math.round(el.clientWidth * ratio);
      const height = Math.round(el.clientHeight * ratio);
      const active = captions.filter((caption) => time >= caption.from && time < caption.to);
      const key = `${width}x${height}:${active.map((caption) => caption.id).join()}`;
      if (key === drawn) return;
      drawn = key;
      el.width = width;
      el.height = height;
      drawCaptions(ctx, captions, time);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, el.width, el.height);
    };
  }, [stored, media]);
  return (
    <canvas
      ref={canvas}
      aria-hidden
      data-testid="caption-overlay"
      className="absolute inset-0 w-full h-full pointer-events-none z-10"
    />
  );
}
