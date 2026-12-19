"use client";

import { Pipette } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useBrandColors } from "@/lib/brandColors";

type EyeDropperResult = { sRGBHex: string };
declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<EyeDropperResult> };
  }
}

const noop = () => () => {};
const hasEyeDropper = () => !!window.EyeDropper;

/** One-click brand colours next to a colour control, plus a screen eyedropper where the browser has one. */
export default function BrandSwatches({ label, onPick }: { label: string; onPick: (color: string) => void }) {
  const colors = useBrandColors();
  const dropper = useSyncExternalStore(noop, hasEyeDropper, () => false);
  if (!colors.length && !dropper) return null;
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={`${label} brand colors`}>
      {dropper && (
        <button
          aria-label={`Eyedropper for ${label.toLowerCase()}`}
          title="Pick a color from the screen"
          className="grid h-5! w-5! min-w-0 place-items-center rounded-full border border-panel-border p-0!"
          onClick={async () => {
            try {
              onPick((await new window.EyeDropper!().open()).sRGBHex);
            } catch {
              // The user pressed Escape; keep the current colour.
            }
          }}
        >
          <Pipette size={11} />
        </button>
      )}
      {colors.map((color) => (
        <button
          key={color}
          aria-label={`${label} brand color ${color}`}
          title={color}
          className="h-5! w-5! min-w-0 rounded-full border border-white/20 p-0!"
          style={{ background: color }}
          onClick={() => onPick(color)}
        />
      ))}
    </div>
  );
}
