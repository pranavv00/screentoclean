import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";

import { snapshot as style } from "@/lib/projects";
type Style = ReturnType<typeof style>;

export function useHistory() {
  const history = useRef({ past: [] as Style[], future: [] as Style[], restoring: false });
  const [available, setAvailable] = useState({ undo: false, redo: false });
  function refresh() {
    const { past, future } = history.current;
    setAvailable({ undo: !!past.length, redo: !!future.length });
  }
  useEffect(() => {
    const stack = history.current;
    let dragging = false;
    let grouped = false;
    function begin(event: PointerEvent) {
      dragging = event.target instanceof HTMLInputElement && event.target.type === "range";
      grouped = false;
    }
    function end() {
      dragging = grouped = false;
    }
    document.addEventListener("pointerdown", begin);
    document.addEventListener("pointerup", end);
    document.addEventListener("pointercancel", end);
    const unsubscribe = useEditorStore.subscribe((next, previous) => {
      if (stack.restoring) return;
      if (next.image !== previous.image) {
        stack.past = [];
      } else {
        const before = style(previous);
        if (!(Object.keys(before) as (keyof Style)[]).some((key) => before[key] !== next[key])) return;
        if (grouped) return;
        stack.past.push(before);
        if (stack.past.length > 100) stack.past.shift();
        grouped = dragging;
      }
      stack.future = [];
      refresh();
    });
    return () => {
      unsubscribe();
      document.removeEventListener("pointerdown", begin);
      document.removeEventListener("pointerup", end);
      document.removeEventListener("pointercancel", end);
    };
  }, []);

  function move(redo = false) {
    const stack = history.current;
    const entry = (redo ? stack.future : stack.past).pop();
    if (!entry) return;
    (redo ? stack.past : stack.future).push(style(useEditorStore.getState()));
    stack.restoring = true;
    try {
      useEditorStore.setState(entry);
    } finally {
      stack.restoring = false;
    }
    refresh();
  }
  return { available, move };
}
