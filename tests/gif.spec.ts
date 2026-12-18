import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { encodeGif } from "../src/lib/gif";

/** 32 frames at 50 ms: about 1.6 s of solid colour, like tests/video.spec.ts. */
async function importFixture(page: Page) {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const data = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const rec = new MediaRecorder(canvas.captureStream(20), { mimeType: "video/webm" });
    const clip = new Promise<Blob>((resolve) => (rec.ondataavailable = (e) => resolve(e.data)));
    rec.start();
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = i < 16 ? "red" : "#00ff00";
      ctx.fillRect(0, 0, 300, 150);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    rec.stop();
    return Array.from(new Uint8Array(await (await clip).arrayBuffer()));
  });
  await page
    .locator("#media-file")
    .setInputFiles({ name: "clip.webm", mimeType: "video/webm", buffer: Buffer.from(data) });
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

async function chooseGif(page: Page, fps: string, width: string) {
  await page.getByRole("button", { name: /Video format/ }).click();
  await page.getByRole("combobox", { name: "Format" }).selectOption("gif");
  await page.getByRole("combobox", { name: "Frame rate" }).selectOption(fps);
  await page.getByRole("combobox", { name: "Max width" }).selectOption(width);
  await page.keyboard.press("Escape");
}

type Parsed = { width: number; height: number; loops: boolean; delays: number[] };

/** Walk the GIF block structure without decoding pixels. */
function parseGif(b: Buffer): Parsed {
  expect(b.subarray(0, 6).toString("latin1")).toBe("GIF89a");
  const width = b.readUInt16LE(6);
  const height = b.readUInt16LE(8);
  let o = 13 + (b[10] & 0x80 ? 3 * 2 ** ((b[10] & 7) + 1) : 0);
  let loops = false;
  const delays: number[] = [];
  const skipSubBlocks = () => {
    while (b[o]) o += b[o] + 1;
    o++;
  };
  while (b[o] !== 0x3b) {
    if (b[o] === 0x21) {
      const label = b[o + 1];
      if (label === 0xff && b.subarray(o + 3, o + 14).toString("latin1") === "NETSCAPE2.0")
        loops = b.readUInt16LE(o + 16) === 0;
      if (label === 0xf9) delays.push(b.readUInt16LE(o + 4));
      o += 2;
      skipSubBlocks();
    } else if (b[o] === 0x2c) {
      const packed = b[o + 9];
      o += 10 + (packed & 0x80 ? 3 * 2 ** ((packed & 7) + 1) : 0) + 1;
      skipSubBlocks();
    } else throw new Error(`Unexpected GIF block 0x${b[o].toString(16)} at ${o}`);
  }
  return { width, height, loops, delays };
}

test("encoder round-trips a synthetic image through Chrome's GIF decoder", async ({ page }) => {
  const [w, h] = [16, 8];
  const colours = [
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
    [255, 255, 255],
  ];
  const frame = (shift: number) => {
    const px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) px.set([...colours[(Math.floor(x / 4) + shift) % 4], 255], (y * w + x) * 4);
    return px;
  };
  const frames = [frame(0), frame(0), frame(1)];
  const bytes = Buffer.from(encodeGif(w, h, frames, 10));
  expect(parseGif(bytes)).toEqual({ width: w, height: h, loops: true, delays: [10, 10, 10] });
  await page.goto("/editor");
  const decoded = await page.evaluate(
    async ({ data, count }) => {
      const decoder = new ImageDecoder({ data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), type: "image/gif" });
      const out: number[][] = [];
      for (let i = 0; i < count; i++) {
        const { image } = await decoder.decode({ frameIndex: i });
        const canvas = new OffscreenCanvas(image.displayWidth, image.displayHeight);
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        out.push(Array.from(ctx.getImageData(0, 0, canvas.width, canvas.height).data));
      }
      return out;
    },
    { data: bytes.toString("base64"), count: frames.length },
  );
  decoded.forEach((pixels, i) =>
    pixels.forEach((value, j) => expect(Math.abs(value - frames[i][j]), `frame ${i} byte ${j}`).toBeLessThanOrEqual(8)),
  );
});

test("GIF export at 2× speed has the styled background, loop and frame timing", async ({ page }) => {
  const duration = await importFixture(page);
  await page.getByLabel("Playback speed").selectOption("2");
  await chooseGif(page, "10", "480");
  const pending = page.waitForEvent("download");
  const started = Date.now();
  await page.getByRole("button", { name: /Export GIF/ }).click();
  const file = await pending;
  const elapsed = Date.now() - started;
  expect(file.suggestedFilename()).toBe("Untitled project.gif");
  const bytes = await readFile(await file.path());
  const gif = parseGif(bytes);
  console.log(`GIF ${bytes.length} bytes, ${gif.delays.length} frames, ${gif.width}x${gif.height}, ${elapsed} ms`);
  expect(gif.width).toBeLessThanOrEqual(480);
  expect(gif.width).toBeGreaterThan(100);
  expect(gif.loops).toBe(true);
  const expected = (duration * 10) / 2;
  expect(Math.abs(gif.delays.length - expected)).toBeLessThanOrEqual(2);
  expect(gif.delays.every((d) => d === 10)).toBe(true);
  const [corner, middle] = await page.evaluate(async (data) => {
    const decoder = new ImageDecoder({ data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), type: "image/gif" });
    const { image } = await decoder.decode({ frameIndex: 0 });
    const canvas = new OffscreenCanvas(image.displayWidth, image.displayHeight);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const at = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data);
    return [at(2, 2), at(canvas.width >> 1, canvas.height >> 1)];
  }, bytes.toString("base64"));
  // Default gradient starts at #845EC2 in the top-left corner.
  [132, 94, 194].forEach((value, c) => expect(Math.abs(corner[c] - value)).toBeLessThanOrEqual(24));
  // The fixture's first half is red.
  expect(middle[0]).toBeGreaterThan(200);
  expect(middle[1]).toBeLessThan(60);
});

test("2× speed halves the exported video's duration", async ({ page }) => {
  const duration = await importFixture(page);
  await page.getByLabel("Playback speed").selectOption("2");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export video/ }).click();
  const file = await pending;
  const bytes = await readFile(await file.path());
  const length = await page.evaluate(
    async (data) => {
      const v = document.createElement("video");
      v.src = "data:video/" + data.ext + ";base64," + data.bytes;
      v.muted = true;
      const ended = new Promise<void>((resolve) => (v.onended = () => resolve()));
      await v.play();
      await ended;
      return v.currentTime;
    },
    { bytes: bytes.toString("base64"), ext: file.suggestedFilename().split(".").pop() },
  );
  expect(length).toBeGreaterThan(duration / 2 - 0.3);
  expect(length).toBeLessThan(duration / 2 + 0.3);
});

test("Cancel stops a GIF export", async ({ page }) => {
  await importFixture(page);
  await page.getByLabel("Playback speed").selectOption("0.5");
  await chooseGif(page, "20", "800");
  let downloaded = false;
  page.on("download", () => (downloaded = true));
  await page.getByRole("button", { name: /Export GIF/ }).click();
  await page.getByRole("button", { name: /Cancel/ }).dispatchEvent("click");
  await expect(page.getByRole("button", { name: /Export GIF/ })).toBeEnabled();
  await page.waitForTimeout(3000);
  expect(downloaded).toBe(false);
  await expect(page.locator("#export-status")).toHaveText("");
});
