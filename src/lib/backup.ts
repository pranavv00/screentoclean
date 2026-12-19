import { useEditorStore } from "@/store/useEditorStore";
import { readSource, snapshot, writeProject, type Project } from "./projects";

const FORMAT = "screentoclean-backup";
const VERSION = 1;
export const MAX_BACKUP_BYTES = 200 * 1024 * 1024;
const MAX_IMAGE_BYTES = 50 * 1024 * 1024;
const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/bmp",
  "image/svg+xml",
];

export type BackupEntry = {
  project: Project;
  source: { type: string; base64: string };
};
export type Backup = {
  format: typeof FORMAT;
  version: typeof VERSION;
  projects: BackupEntry[];
};

function bytesToBase64(bytes: ArrayBuffer) {
  const view = new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < view.length; i += 0x8000)
    binary += String.fromCharCode(...view.subarray(i, i + 0x8000));
  return btoa(binary);
}

function base64ToBytes(base64: string) {
  const binary = atob(base64);
  const view = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) view[i] = binary.charCodeAt(i);
  return view.buffer;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** True when `value` could stand in for `model`: same primitive type, array for array, and matching fields for objects. */
function sameShape(value: unknown, model: unknown): boolean {
  if (model === null) return value === null || isRecord(value);
  if (Array.isArray(model)) return Array.isArray(value);
  if (typeof model === "object")
    // A field added after the backup was made is simply absent; `withDefaults` fills it in.
    return (
      isRecord(value) &&
      Object.entries(model).every(
        ([key, field]) =>
          value[key] === undefined || sameShape(value[key], field),
      )
    );
  return typeof value === typeof model;
}

/** Fills fields the backup predates from the editor's defaults, so older backups open like current projects. */
function withDefaults(value: unknown, model: unknown): unknown {
  if (!isRecord(value) || !isRecord(model)) return value;
  return {
    ...model,
    ...Object.fromEntries(
      Object.entries(value).map(([key, field]) => [
        key,
        withDefaults(field, model[key]),
      ]),
    ),
  };
}

function parseEntry(value: unknown, index: number): BackupEntry | string {
  const where = `Project ${index + 1}`;
  if (!isRecord(value) || !isRecord(value.project) || !isRecord(value.source))
    return `${where} is missing its project or image.`;
  const { project, source } = value;
  if (project.version !== 1)
    return `${where} uses an unsupported project version.`;
  if (typeof project.name !== "string")
    return `${where} has an invalid name.`;
  if (
    typeof project.modified !== "number" ||
    !Number.isFinite(project.modified)
  )
    return `${where} has an invalid modified time.`;
  if (!isRecord(project.style)) return `${where} has no style settings.`;
  if (typeof source.type !== "string" || !IMAGE_TYPES.includes(source.type))
    return `${where} has an unsupported image type.`;
  if (
    typeof source.base64 !== "string" ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(source.base64) ||
    source.base64.length % 4 !== 0
  )
    return `${where} has a corrupted image.`;
  if ((source.base64.length * 3) / 4 > MAX_IMAGE_BYTES)
    return `${where} image is larger than 50 MB.`;
  // Keep only the style keys the editor knows, so a backup cannot set unrelated editor state.
  const defaults: Record<string, unknown> = snapshot(
    useEditorStore.getInitialState(),
  );
  const style = Object.fromEntries(
    Object.entries(project.style).filter(([key]) => key in defaults),
  );
  // Refuse a setting whose shape differs from the editor's own, so a project that cannot open is never stored.
  const malformed = Object.keys(style).find(
    (key) => !sameShape(style[key], defaults[key]),
  );
  if (malformed) return `${where} has an invalid "${malformed}" setting.`;
  for (const key of Object.keys(style))
    style[key] = withDefaults(style[key], defaults[key]);
  return {
    project: {
      version: 1,
      id: "",
      // The editor caps names at 80; a longer one from any entry point is shortened, never a reason to lose the project.
      name: project.name.slice(0, 80),
      modified: project.modified,
      style: style as Project["style"],
    },
    source: { type: source.type, base64: source.base64 },
  };
}

export function parseBackup(text: string): Backup | string {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return "This file is not a ScreenToClean backup (it is not valid JSON).";
  }
  if (!isRecord(data) || data.format !== FORMAT)
    return "This file is not a ScreenToClean backup.";
  if (typeof data.version !== "number")
    return "This backup has no format version.";
  if (data.version > VERSION)
    return "This backup was made by a newer version of ScreenToClean. Update the app and try again.";
  if (data.version !== VERSION)
    return "This backup format version is not supported.";
  if (!Array.isArray(data.projects) || !data.projects.length)
    return "This backup contains no projects.";
  const projects: BackupEntry[] = [];
  for (const [index, value] of data.projects.entries()) {
    const entry = parseEntry(value, index);
    if (typeof entry === "string") return entry;
    projects.push(entry);
  }
  return { format: FORMAT, version: VERSION, projects };
}

export async function exportBackup(items: Project[]): Promise<Backup> {
  const projects = await Promise.all(
    items.map(async (project) => {
      const { type, bytes } = await readSource(project.id);
      return { project, source: { type, base64: bytesToBase64(bytes) } };
    }),
  );
  return { format: FORMAT, version: VERSION, projects };
}

/** Stores every project in the backup under a fresh id, so importing never overwrites. */
/** Stores every project, or none: each image must decode first. Returns the reason when nothing was stored. */
export async function importBackup(backup: Backup) {
  const sources = backup.projects.map(({ source }) => ({
    type: source.type,
    bytes: base64ToBytes(source.base64),
  }));
  for (const [index, source] of sources.entries()) {
    const image = new Image();
    image.src = URL.createObjectURL(
      new Blob([source.bytes], { type: source.type }),
    );
    try {
      await image.decode();
    } catch {
      return `Project ${index + 1} has a corrupted image.`;
    } finally {
      URL.revokeObjectURL(image.src);
    }
  }
  for (const [index, { project }] of backup.projects.entries())
    await writeProject({ ...project, id: crypto.randomUUID() }, sources[index]);
  return null;
}

export function download(backup: Backup, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(backup)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.replace(/[^\w .-]+/g, "_").trim() || "project"}.screentoclean.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
