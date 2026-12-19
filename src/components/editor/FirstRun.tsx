"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";

const KEY = "studio-tips-dismissed";

/** First visit only: not after a dismiss, not in an automated browser unless `?tips` asks to act like a person. */
export function showTips() {
  try {
    if (localStorage.getItem(KEY)) return false;
  } catch {
    return false;
  }
  return !navigator.webdriver || new URLSearchParams(location.search).has("tips");
}

/** Each step names the controls it points at, first visible one wins. */
const steps = [
  {
    title: "Style it",
    body: "Presets set the background, padding, shadow and frame in one click.",
    anchors: ['#Style aside', 'button[aria-controls="Style"]'],
  },
  {
    title: "Mark it up",
    body: "Crop, annotate, blur or redact from the Adjust panel once an image is in.",
    anchors: ['#Adjust aside', 'button[aria-controls="Adjust"]'],
  },
  {
    title: "Export it",
    body: "Download the image, or open the menu next to it for formats, scale and every social size.",
    anchors: ["#export-action"],
  },
];

function anchor(selectors: string[]) {
  for (const selector of selectors) {
    const element = document.querySelector<HTMLElement>(selector);
    const box = element?.getBoundingClientRect();
    if (element && box && box.width && box.height) return element;
  }
  return null;
}

export default function FirstRun({ close }: { close: () => void }) {
  const [step, setStep] = useState(0);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  function dismiss() {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* Shown again next visit. */
    }
    close();
  }

  useLayoutEffect(() => {
    const target = anchor(steps[step].anchors);
    const place = () => {
      const box = card.current?.getBoundingClientRect();
      if (!box) return;
      const margin = 12;
      const at = target?.getBoundingClientRect();
      let top = innerHeight / 2 - box.height / 2;
      let left = innerWidth / 2 - box.width / 2;
      if (at) {
        const room = (side: "left" | "right") => (side === "left" ? at.left : innerWidth - at.right) - margin;
        if (at.height > innerHeight / 2 && Math.max(room("left"), room("right")) >= box.width) {
          // A tall side panel: sit beside it.
          left = room("left") > room("right") ? at.left - box.width - margin : at.right + margin;
          top = at.top + 80;
        } else {
          top = at.bottom + margin + box.height < innerHeight ? at.bottom + margin : at.top - box.height - margin;
          left = at.left + at.width / 2 - box.width / 2;
        }
      }
      setPosition({
        top: Math.max(margin, Math.min(top, innerHeight - box.height - margin)),
        left: Math.max(margin, Math.min(left, innerWidth - box.width - margin)),
      });
    };
    target?.setAttribute("data-coach", "");
    place();
    addEventListener("resize", place);
    return () => {
      target?.removeAttribute("data-coach");
      removeEventListener("resize", place);
    };
  }, [step]);

  const placed = position !== null;
  useEffect(() => {
    if (placed) next.current?.focus();
  }, [step, placed]);
  const escape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
    event.stopImmediatePropagation();
    dismiss();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => escape(event);
    addEventListener("keydown", listener, true);
    return () => removeEventListener("keydown", listener, true);
  }, []);

  const last = step === steps.length - 1;
  return (
    <div
      ref={card}
      role="dialog"
      aria-labelledby="coach-title"
      aria-describedby="coach-body"
      className="coach"
      style={position ?? { visibility: "hidden" }}
    >
      <p className="coach-count">
        Tip {step + 1} of {steps.length}
      </p>
      <h2 id="coach-title">{steps[step].title}</h2>
      <p id="coach-body">{steps[step].body}</p>
      <div className="coach-actions">
        <button onClick={dismiss}>Skip tips</button>
        {step > 0 && <button onClick={() => setStep(step - 1)}>Back</button>}
        <button ref={next} className="coach-next" onClick={() => (last ? dismiss() : setStep(step + 1))}>
          {last ? "Done" : "Next"}
        </button>
      </div>
    </div>
  );
}
