import { useState, useEffect } from "react";
import { flatten, type Markup } from "@/lib/markup";
import { useEditorStore } from "@/store/useEditorStore";

type Result = { src: string; markup: Markup; url: string | null };

export function useComposition(paused: boolean) {
  const src = useEditorStore((state) => state.image);
  const markup = useEditorStore((state) => state.markup);
  const [result, setResult] = useState<Result>();
  const edited = !!src && (!!markup.adjustments || !!markup.crop || markup.layers.length > 0);
  const current = result?.src === src && result?.markup === markup;

  useEffect(() => {
    if (!edited || paused || current) return;
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => {
        flatten(src, markup, controller.signal)
          .then((blob) => {
            if (!controller.signal.aborted) setResult({ src, markup, url: URL.createObjectURL(blob) });
          })
          .catch(() => {
            if (!controller.signal.aborted) setResult({ src, markup, url: null });
          });
      },
      markup.adjustments ? 80 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [src, markup, edited, paused, current]);
  useEffect(
    () => () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    },
    [result],
  );

  if (!edited) return { image: src, status: "" };
  // Keep the last safe frame visible while a color or orientation adjustment renders.
  if (
    !current &&
    result?.src === src &&
    result.url &&
    result.markup.layers === markup.layers &&
    result.markup.crop === markup.crop
  ) {
    return { image: result.url, status: "", pending: true };
  }
  if (!current) return { image: null, status: paused ? "Editing screenshot…" : "Applying edits…" };
  return {
    image: result.url,
    status: result.url ? "" : "Cannot apply edits. Undo or choose a smaller crop.",
  };
}
