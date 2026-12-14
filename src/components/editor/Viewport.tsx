import { useRef, useState } from "react";
import { Minus, Plus, Replace, Scan, ScanEye } from "lucide-react";

type Props = {
  children: React.ReactNode;
  image: string | null;
  compare: boolean;
  preview: boolean;
  replace: () => void;
};

const center = { x: 0, y: 0 };

export default function Viewport({ children, image, compare, preview, replace }: Props) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState(center);
  const origin = useRef(center);
  const [original, setOriginal] = useState(false);
  const scale = preview ? 1 : zoom;
  const offset = preview ? center : pan;
  const showOriginal = original && compare && image && !preview;
  function fit() {
    setZoom(1);
    setPan(center);
  }
  return (
    <>
      <div
        className="stage-view"
        style={{
          transform: `translate(${offset.x}px,${offset.y}px) scale(${scale})`,
          cursor: image && !preview ? "grab" : undefined,
          touchAction: image ? "none" : "auto",
        }}
        onPointerDown={(event) => {
          if (!image || preview || event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          origin.current = { x: event.clientX - pan.x, y: event.clientY - pan.y };
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId) && image && !preview) {
            setPan({ x: event.clientX - origin.current.x, y: event.clientY - origin.current.y });
          }
        }}
        onDoubleClick={fit}
      >
        <div className={showOriginal ? "invisible contents" : "contents"}>{children}</div>
        {showOriginal && (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="Screenshot without styling" className="absolute max-h-full max-w-full" src={image} />
        )}
      </div>
      {image && !preview && (
        <div className="studio-tools stage-tools">
          <button title="Replace media" onClick={replace}>
            <Replace />
          </button>
          {compare && (
            <button
              title="Show without styling"
              aria-pressed={original}
              className="aria-pressed:bg-accent aria-pressed:text-white"
              onClick={() => setOriginal(!original)}
            >
              <ScanEye />
            </button>
          )}
          <span className="h-4 border-l border-panel-border mx-1" />
          <button title="Zoom out" disabled={zoom <= 0.25} onClick={() => setZoom(zoom - 0.25)}>
            <Minus />
          </button>
          <button title="Reset view" className="tabular-nums" onClick={fit}>
            {zoom * 100}%
          </button>
          <button title="Zoom in" disabled={zoom >= 4} onClick={() => setZoom(zoom + 0.25)}>
            <Plus />
          </button>
          <button title="Fit canvas" onClick={fit}>
            <Scan />
          </button>
        </div>
      )}
    </>
  );
}
