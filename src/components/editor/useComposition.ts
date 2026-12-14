import { useState, useEffect } from "react";
import { flatten, type Markup } from "@/lib/markup";
import { useEditorStore } from "@/store/useEditorStore";

type Result = { src: string; markup: Markup; url: string | null };

export function useComposition(paused: boolean) {
  const src = useEditorStore((state) => state.image);
  const markup = useEditorStore((state) => state.markup);
  const [result, setResult] = useState<Result>();
  const edited = !!src && (!!markup.crop || markup.layers.length > 0);
  const current = result?.src === src && result?.markup === markup;

  useEffect(() => {
    if (!edited || paused || current) return;
    let stale = false;
    flatten(src, markup)
      .then((blob) => {
        if (!stale) setResult({ src, markup, url: URL.createObjectURL(blob) });
      })
      .catch(() => {
        if (!stale) setResult({ src, markup, url: null });
      });
    return () => {
      stale = true;
    };
  }, [src, markup, edited, paused, current]);
  useEffect(
    () => () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    },
    [result],
  );

  if (!edited) return { image: src, status: "" };
  if (!current) return { image: null, status: paused ? "Editing screenshot…" : "Applying edits…" };
  return {
    image: result.url,
    status: result.url ? "" : "Cannot apply edits. Undo or choose a smaller crop.",
  };
}
