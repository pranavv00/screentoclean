"use client";

import { useBrandColors } from "@/lib/brandColors";

/** One-click brand colours next to a colour control; renders nothing until a brand colour is saved. */
export default function BrandSwatches({ label, onPick }: { label: string; onPick: (color: string) => void }) {
  const colors = useBrandColors();
  if (!colors.length) return null;
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={`${label} brand colors`}>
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
