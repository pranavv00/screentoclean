import { test, expect, type Page, type Download } from "@playwright/test";
import { readFile } from "node:fs/promises";
import {
  fullClip,
  keptSegments,
  mergeSpans,
  outputDuration,
  toOutput,
  toSource,
  type Clip,
} from "../src/lib/clip";

/** 3 s fixture: red for the first second, green for the second, blue for the third. */
async function importFixture(page: Page) {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const data = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const rec = new MediaRecorder(canvas.captureStream(20), { mimeType: "video/webm" });
    const clip = new Promise<Blob>((resolve) => (rec.ondataavailable = (e) => resolve(e.data)));
    rec.start();
    const started = performance.now();
    for (;;) {
      const t = (performance.now() - started) / 1000;
      if (t > 3) break;
      ctx.fillStyle = t < 1 ? "red" : t < 2 ? "#00ff00" : "blue";
      ctx.fillRect(0, 0, 300, 150);
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    rec.stop();
    return Array.from(new Uint8Array(await (await clip).arrayBuffer()));
  });
  await page
    .locator("#media-file")
    .setInputFiles({ name: "cuts.webm", mimeType: "video/webm", buffer: Buffer.from(data) });
  await expect(page.getByLabel("Playhead")).toBeEnabled();
  await expect(page.getByText(/^\d+\.\d\ds$/).last()).toBeVisible();
  return page.locator("video").first().evaluate(async (v: HTMLVideoElement) => {
    const probe = document.createElement("video");
    probe.muted = true;
    probe.src = v.src;
    await new Promise((resolve) => (probe.onloadedmetadata = resolve));
    if (!Number.isFinite(probe.duration)) {
      probe.currentTime = 1e9;
      await new Promise((resolve) => (probe.onseeked = resolve));
    }
    return probe.duration;
  });
}

/** Split at 0.9 s and 2.1 s and delete the middle segment, which holds all of the green. */
async function cutMiddle(page: Page) {
  const scrub = page.getByLabel("Playhead");
  await scrub.fill("0.9");
  await page.keyboard.press("s");
  await scrub.fill("2.1");
  await page.keyboard.press("s");
  await page.getByRole("button", { name: "Segment 0.90s to 2.10s" }).click();
  await page.keyboard.press("Delete");
  await expect(page.getByRole("button", { name: "Restore cut 0.90s to 2.10s" })).toBeVisible();
}

type Sample = { t: number; r: number; g: number; b: number; ink: number };

/** Ink is near-white pixels in the bottom quarter, centre 60 %: where a bottom caption draws. */
const sampleScript = `
  window.__sample = (ctx, w, h, t) => {
    const [r, g, b] = ctx.getImageData(w >> 1, h >> 1, 1, 1).data;
    const band = ctx.getImageData(Math.round(w * 0.2), Math.round(h * 0.75), Math.round(w * 0.6), Math.round(h * 0.25)).data;
    let ink = 0;
    for (let i = 0; i < band.length; i += 4) if (band[i] > 225 && band[i + 1] > 225 && band[i + 2] > 225) ink++;
    return { t, r, g, b, ink };
  };`;

async function exportAndDecodeVideo(page: Page): Promise<{ length: number; samples: Sample[] }> {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export video/ }).click();
  const file = await pending;
  const bytes = await readFile(await file.path());
  await page.addScriptTag({ content: sampleScript });
  return page.evaluate(
    async (data) => {
      const v = document.createElement("video");
      v.src = "data:video/" + data.ext + ";base64," + data.bytes;
      v.muted = true;
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const samples: Sample[] = [];
      const ended = new Promise<void>((resolve) => (v.onended = () => resolve()));
      const each = (_: number, meta: VideoFrameCallbackMetadata) => {
        ctx.canvas.width = v.videoWidth;
        ctx.canvas.height = v.videoHeight;
        ctx.drawImage(v, 0, 0);
        // @ts-expect-error injected helper
        samples.push(window.__sample(ctx, v.videoWidth, v.videoHeight, meta.mediaTime));
        v.requestVideoFrameCallback(each);
      };
      v.requestVideoFrameCallback(each);
      await v.play();
      await ended;
      return { length: v.currentTime, samples };
    },
    { bytes: bytes.toString("base64"), ext: file.suggestedFilename().split(".").pop() },
  );
}

async function chooseGif(page: Page) {
  await page.getByRole("button", { name: /Video format/ }).click();
  await page.getByRole("combobox", { name: "Format" }).selectOption("gif");
  await page.getByRole("combobox", { name: "Frame rate" }).selectOption("10");
  await page.getByRole("combobox", { name: "Max width" }).selectOption("480");
  await page.keyboard.press("Escape");
}

async function exportAndDecodeGif(page: Page): Promise<Sample[]> {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export GIF/ }).click();
  const bytes = await readFile(await (await pending).path());
  await page.addScriptTag({ content: sampleScript });
  return page.evaluate(async (data) => {
    const decoder = new ImageDecoder({ data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), type: "image/gif" });
    await decoder.tracks.ready;
    const count = decoder.tracks.selectedTrack!.frameCount;
    const samples: Sample[] = [];
    for (let i = 0; i < count; i++) {
      const { image } = await decoder.decode({ frameIndex: i });
      const canvas = new OffscreenCanvas(image.displayWidth, image.displayHeight);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      // @ts-expect-error injected helper
      samples.push(window.__sample(ctx, canvas.width, canvas.height, i / 10));
    }
    return samples;
  }, bytes.toString("base64"));
}

const isGreen = (s: Sample) => s.g > 150 && s.r < 100 && s.b < 100;

test("time mapping across cuts and speed", () => {
  // Zero-length cuts vanish; overlapping and touching cuts merge; cuts clamp into the trim.
  expect(mergeSpans([{ from: 1, to: 1 }], 0, 5)).toEqual([]);
  expect(
    mergeSpans(
      [
        { from: 3, to: 4 },
        { from: 1, to: 2 },
        { from: 2, to: 2.5 },
        { from: 3.5, to: 9 },
      ],
      0,
      5,
    ),
  ).toEqual([
    { from: 1, to: 2.5 },
    { from: 3, to: 5 },
  ]);
  const clip: Clip = {
    ...fullClip,
    start: 0.5,
    end: 6,
    speed: 2,
    cuts: [
      { from: 2, to: 3 },
      { from: 3, to: 3.5 },
      { from: 4, to: 4 },
    ],
  };
  expect(keptSegments(clip, 10)).toEqual([
    { from: 0.5, to: 2 },
    { from: 3.5, to: 6 },
  ]);
  expect(outputDuration(clip, 10)).toBeCloseTo(2);
  expect(toSource(clip, 10, 0)).toBeCloseTo(0.5);
  expect(toSource(clip, 10, 0.5)).toBeCloseTo(1.5);
  expect(toSource(clip, 10, 0.75)).toBeCloseTo(3.5);
  expect(toSource(clip, 10, 99)).toBeCloseTo(6);
  expect(toOutput(clip, 10, 2.5)).toBeCloseTo(0.75);
  expect(toOutput(clip, 10, 5)).toBeCloseTo(1.5);
  for (const output of [0.1, 0.6, 1.2, 1.9]) expect(toOutput(clip, 10, toSource(clip, 10, output))).toBeCloseTo(output);
  // Old clips without cuts behave as before.
  expect(outputDuration({ ...fullClip, end: 4 }, 10)).toBeCloseTo(4);
});

test("a cut middle never reaches the video export", async ({ page }) => {
  const duration = await importFixture(page);
  await cutMiddle(page);
  const { length, samples } = await exportAndDecodeVideo(page);
  expect(length).toBeGreaterThan(duration - 1.2 - 0.3);
  expect(length).toBeLessThan(duration - 1.2 + 0.3);
  expect(samples.length).toBeGreaterThan(10);
  expect(samples.filter(isGreen)).toEqual([]);
  expect(samples.some((s) => s.r > 200 && s.g < 60)).toBe(true);
  expect(samples.some((s) => s.b > 200 && s.g < 60)).toBe(true);
});

test("a cut middle never reaches the GIF export", async ({ page }) => {
  const duration = await importFixture(page);
  await cutMiddle(page);
  await chooseGif(page);
  const samples = await exportAndDecodeGif(page);
  expect(Math.abs(samples.length - (duration - 1.2) * 10)).toBeLessThanOrEqual(2);
  expect(samples.filter(isGreen)).toEqual([]);
});

test("speed plus cuts gives kept duration divided by speed", async ({ page }) => {
  const duration = await importFixture(page);
  await cutMiddle(page);
  await page.getByLabel("Playback speed").selectOption("2");
  const { length } = await exportAndDecodeVideo(page);
  const expected = (duration - 1.2) / 2;
  expect(length).toBeGreaterThan(expected - 0.3);
  expect(length).toBeLessThan(expected + 0.3);
});

async function addCaption(page: Page) {
  // Caption from 1.0 s to the clip's end (default length 2 s, clamped to the trim).
  await page.getByLabel("Playhead").fill("1");
  await page.getByRole("button", { name: "Caption", exact: true }).click();
  await page.getByLabel("Caption text").fill("HELLO CAPTION WORLD");
  await expect(page.getByText(/^1\.00s to 2\.9\ds$/)).toBeVisible();
}

test("a caption shows in the bottom band only during its range, in preview, video and GIF", async ({ page }) => {
  await importFixture(page);
  await addCaption(page);
  const overlayInk = (at: string) =>
    page.getByLabel("Playhead").fill(at).then(() =>
      page.waitForTimeout(300).then(() =>
        page.getByTestId("caption-overlay").evaluate((canvas: HTMLCanvasElement) => {
          const ctx = canvas.getContext("2d")!;
          const { width: w, height: h } = canvas;
          const band = ctx.getImageData(0, Math.round(h * 0.75), w, Math.round(h * 0.25)).data;
          let ink = 0;
          for (let i = 0; i < band.length; i += 4) if (band[i + 3] > 200 && band[i] > 225) ink++;
          return ink;
        }),
      ),
    );
  expect(await overlayInk("0.5")).toBe(0);
  expect(await overlayInk("1.5")).toBeGreaterThan(20);

  const { samples } = await exportAndDecodeVideo(page);
  const before = samples.filter((s) => s.t < 0.9);
  const during = samples.filter((s) => s.t > 1.15 && s.t < 2.7);
  expect(before.length).toBeGreaterThan(3);
  expect(during.length).toBeGreaterThan(3);
  expect(before.every((s) => s.ink === 0)).toBe(true);
  expect(during.every((s) => s.ink > 20)).toBe(true);

  await chooseGif(page);
  const frames = await exportAndDecodeGif(page);
  expect(frames.filter((s) => s.t < 0.95).every((s) => s.ink === 0)).toBe(true);
  expect(frames.filter((s) => s.t > 1.05 && s.t < 2.8).every((s) => s.ink > 10)).toBe(true);
});

test("SRT import and export round trip; malformed SRT is refused", async ({ page }) => {
  await importFixture(page);
  const srt = "1\n00:00:00,500 --> 00:00:01,250\nFirst line\n\n2\n00:00:02,000 --> 00:00:02,900\nSecond\ntwo lines\n";
  await page.getByLabel("Import SRT").setInputFiles({ name: "a.srt", mimeType: "text/plain", buffer: Buffer.from(srt) });
  await expect(page.getByLabel("Caption text")).toHaveCount(2);
  const pending: Promise<Download> = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SRT" }).click();
  const out = await readFile(await (await pending).path(), "utf8");
  expect(out.trim()).toBe(srt.trim());

  await page
    .getByLabel("Import SRT")
    .setInputFiles({ name: "b.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:01 -> 2\nBroken\n") });
  await expect(page.getByRole("alert").filter({ hasText: "hh:mm:ss,ms" })).toBeVisible();
  await expect(page.getByLabel("Caption text")).toHaveCount(2);
});
