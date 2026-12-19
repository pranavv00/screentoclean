import { backgroundPresets } from "@/data/backgrounds";
import { masterPresets, type MasterPreset } from "@/data/presets";
import { socialSizes } from "@/data/sizes";
import { tools, type Tool } from "@/components/editor/MarkupCanvas";
import { useEditorStore, type AspectRatio } from "@/store/useEditorStore";

/** Short, stable link ids for the social sizes in `sizes.ts`. */
const sizeNames: Record<string, string> = {
  x: "X / Twitter post",
  "x-header": "X header",
  og: "Open Graph",
  linkedin: "LinkedIn post",
  instagram: "Instagram post",
  story: "Instagram story",
  youtube: "YouTube thumbnail",
  producthunt: "Product Hunt gallery",
  dribbble: "Dribbble shot",
};
export const sizeIds = new Map<string, AspectRatio>(
  Object.entries(sizeNames).flatMap(([id, name]) => {
    const size = socialSizes.find((item) => item.name === name);
    return size ? [[id, size.ratio] as const] : [];
  }),
);

export const openers = ["code", "post", "batch", "projects", "scan"] as const;
export type Opener = (typeof openers)[number];

/** What a link into the editor asks for, every value already checked against the real registries. */
export type Intent = {
  /** Open the sample project, on this background preset id when given. */
  sample: { bg?: string } | null;
  size: AspectRatio | null;
  preset: MasterPreset | null;
  tool: Tool | null;
  open: Opener | null;
};

const pick = <T extends string>(list: readonly T[], value: string | null) =>
  list.find((item) => item === value) ?? null;

/** Parses `#sample:s2&size=og&tool=Blur`. Unknown keys and values are dropped. Returns null when nothing is valid. */
export function parseIntent(hash: string): Intent | null {
  const [head = "", ...rest] = hash.replace(/^#/, "").split("&");
  const sampleMatch = /^sample(?::(.*))?$/.exec(head);
  let params: URLSearchParams;
  try {
    params = new URLSearchParams((sampleMatch ? rest : [head, ...rest]).join("&"));
  } catch {
    return null;
  }
  const bg = sampleMatch?.[1];
  const intent: Intent = {
    sample: sampleMatch ? { bg: backgroundPresets.some((item) => item.id === bg) ? bg : undefined } : null,
    size: sizeIds.get(params.get("size") ?? "") ?? null,
    preset: masterPresets.find((item) => item.id === params.get("preset")) ?? null,
    tool: pick(tools, params.get("tool")),
    open: pick(openers, params.get("open")),
  };
  return Object.values(intent).some(Boolean) ? intent : null;
}

export type Actions = {
  sample: (bg?: string) => void;
  tool: (tool: Tool) => void;
  code: () => void;
  post: () => void;
  batch: () => void;
};

/**
 * Applies what can be applied now and returns the part that waits for an image, or null.
 * Style changes go straight to the store; tools, scan and batch need media in the editor.
 */
export function applyIntent(intent: Intent, act: Actions): Intent | null {
  if (intent.sample) act.sample(intent.sample.bg);
  const store = useEditorStore.getState();
  if (intent.preset) store.applyPreset({ ...intent.preset.settings, activePresetId: intent.preset.id });
  if (intent.size) store.setAspectRatio(intent.size);
  if (intent.open === "code") act.code();
  if (intent.open === "post") act.post();
  if (intent.open === "projects") document.getElementById("projects")?.click();
  const waiting = { ...intent, sample: null, preset: null, size: null };
  if (waiting.open === "code" || waiting.open === "post" || waiting.open === "projects") waiting.open = null;
  if (!waiting.tool && !waiting.open) return null;
  const { image, isVideo } = useEditorStore.getState();
  if (!image) return waiting;
  if (!isVideo) {
    if (waiting.open === "scan") act.tool("Redact");
    else if (waiting.tool) act.tool(waiting.tool);
  }
  if (waiting.open === "batch") act.batch();
  return null;
}
