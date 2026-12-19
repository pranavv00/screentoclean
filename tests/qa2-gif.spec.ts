import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";

async function importClip(page: Page, includeAudio = false) {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const data = await page.evaluate(async (withAudio) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const stream = canvas.captureStream(20);
    const audio = withAudio ? new AudioContext() : null;
    if (audio) {
      await audio.resume();
      const tone = audio.createOscillator();
      const destination = audio.createMediaStreamDestination();
      tone.connect(destination);
      tone.start();
      stream.addTrack(destination.stream.getAudioTracks()[0]);
    }
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const clip = new Promise<Blob>((resolve) => (recorder.ondataavailable = (e) => resolve(e.data)));
    recorder.start();
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = i < 12 ? "red" : "blue";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    recorder.stop();
    const bytes = await (await clip).arrayBuffer();
    stream.getTracks().forEach((track) => track.stop());
    await audio?.close();
    return Array.from(new Uint8Array(bytes));
  }, includeAudio);
  await page.locator("#media-file").setInputFiles({
    name: "red-then-blue.webm",
    mimeType: "video/webm",
    buffer: Buffer.from(data),
  });
  await expect(page.getByLabel("Playhead")).toBeEnabled();
}

test("applying 3D tilt preserves the paused frame and selected playback speed", async ({ page }) => {
  await importClip(page);
  await page.getByLabel("Playback speed").selectOption("2");
  await page.getByLabel("Playhead").fill("1.00");
  const video = page.locator("#screenshot-preview video");
  const playback = () =>
    video.evaluate((v: HTMLVideoElement) => ({
      time: v.currentTime,
      rate: v.playbackRate,
      paused: v.paused,
      ready: !v.seeking && v.readyState >= 2,
    }));
  const expected = { time: 1, rate: 2, paused: true, ready: true };
  await expect.poll(playback).toEqual(expected);
  await page.getByRole("button", { name: "3D tilt" }).click();
  await page.getByRole("button", { name: "Isometric" }).click();
  await expect(page.getByTestId("tilt-shadow")).toBeVisible();
  await expect(page.getByLabel("Playback speed")).toHaveValue("2");
  await expect(page.getByLabel("Playhead")).toHaveValue("1");
  await expect.poll(playback).toEqual(expected);
});

test("scrubbing outside a zoom point restores the tilted card to its normal size", async ({ page }) => {
  await importClip(page);
  const scrub = page.getByLabel("Playhead");
  await scrub.fill("0.20");
  await page.getByRole("button", { name: "3D tilt" }).click();
  await page.getByRole("button", { name: "Isometric" }).click();
  const video = page.locator("#screenshot-preview video");
  const card = page.getByTestId("screenshot-card");
  const widthRatio = () => card.evaluate((el: HTMLElement) => el.getBoundingClientRect().width / el.offsetWidth);
  await scrub.fill("1.00");
  await page.getByRole("button", { name: "Zoom point" }).click();
  await page.getByLabel("Zoom strength").fill("2.3");
  await expect.poll(widthRatio).toBeGreaterThan(2);
  // The entire ease-out lasts 0.6 seconds on either side of the point.
  await scrub.fill("0.10");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBe(0.1);
  await expect.poll(widthRatio).toBeLessThan(1.2);
});

test("GIF preserves the visible edges of a zoomed and tilted video", async ({ page }, testInfo) => {
  await importClip(page);
  const scrub = page.getByLabel("Playhead");
  await scrub.fill("0.20");
  await page.getByRole("button", { name: "3D tilt" }).click();
  await page.getByRole("button", { name: "Isometric" }).click();
  await scrub.fill("0.10");
  await scrub.fill("0");
  await page.getByRole("button", { name: "Zoom point" }).click();
  await page.getByLabel("Zoom strength").fill("2.5");
  await expect.poll(() => page.getByTestId("screenshot-card").evaluate((el) => el.style.transform)).toContain("scale(2.5");
  const preview = await page.locator("#screenshot-preview").screenshot({ path: testInfo.outputPath("preview.png") });
  await page.getByRole("button", { name: /Video format/ }).click();
  await page.getByRole("combobox", { name: "Format" }).selectOption("gif");
  await page.getByLabel("Frame rate").selectOption("10");
  await page.keyboard.press("Escape");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export GIF/ }).click();
  const download = await pending;
  await download.saveAs(testInfo.outputPath("export.gif"));
  const gif = await readFile(await download.path());

  // The red first frame fills the left edge after zooming. A flat intermediate
  // canvas clipped before the tilt leaves a wedge of background here.
  const [shown, saved] = await page.evaluate(async (data) => {
    return Promise.all(data.map(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const frame = await createImageBitmap(new Blob([bytes]));
      const ctx = new OffscreenCanvas(frame.width, frame.height).getContext("2d")!;
      ctx.drawImage(frame, 0, 0);
      const rgba = ctx.getImageData(Math.floor(frame.width * 0.04), Math.floor(frame.height / 2), 1, 1).data;
      return Array.from(rgba.slice(0, 3));
    }));
  }, [preview.toString("base64"), gif.toString("base64")]);
  expect(shown[0]).toBeGreaterThan(200);
  expect(shown[2]).toBeLessThan(50);
  expect(Math.max(...shown.map((channel, i) => Math.abs(channel - saved[i]))), JSON.stringify({ shown, saved }))
    .toBeLessThan(35);
});

test("video export starts with the source frame instead of an empty browser window", async ({ page }) => {
  await importClip(page, true);
  await page.getByLabel("Playback speed").selectOption("2");
  await page.getByTitle("Unmute", { exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export video/ }).click();
  const file = await pending;
  await file.saveAs(test.info().outputPath(file.suggestedFilename()));
  const bytes = await readFile(await file.path());
  const pixel = await page.evaluate(async ({ data, extension }) => {
    const video = document.createElement("video");
    video.muted = true;
    video.src = "data:video/" + extension + ";base64," + data;
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = reject;
    });
    await new Promise((resolve, reject) => {
      video.onseeked = resolve;
      video.onerror = reject;
      video.currentTime = 0;
    });
    const ctx = new OffscreenCanvas(100, 100).getContext("2d")!;
    ctx.drawImage(video, 0, 0, 100, 100);
    return Array.from(ctx.getImageData(50, 55, 1, 1).data);
  }, { data: bytes.toString("base64"), extension: file.suggestedFilename().split(".").pop() });
  expect(pixel[3]).toBe(255);
  expect(pixel[0], JSON.stringify(pixel)).toBeGreaterThan(200);
});

test("the project name remains readable while naming a GIF on a phone", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await importClip(page);
  await page.getByRole("button", { name: /Video format/ }).click();
  await page.getByRole("combobox", { name: "Format" }).selectOption("gif");
  await page.keyboard.press("Escape");
  const name = page.getByLabel("Project name");
  await name.fill("Demo");
  await page.screenshot({ path: testInfo.outputPath("phone-name.png") });
  const contentWidth = await name.evaluate((el) => {
    const css = getComputedStyle(el);
    return el.getBoundingClientRect().width - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
  });
  expect(contentWidth).toBeGreaterThan(0);
});

test("first-visit offline notice leaves the phone timeline's Zoom point button usable", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await importClip(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.getByRole("status").filter({ hasText: "Ready to work offline" })).toBeVisible();
  await page.getByLabel("Playhead").fill("0.50");
  await page.screenshot({ path: testInfo.outputPath("offline-timeline.png") });
  await page.getByRole("button", { name: "Zoom point" }).click({ timeout: 3000 });
  await expect(page.getByLabel("Zoom strength")).toBeVisible();
});
