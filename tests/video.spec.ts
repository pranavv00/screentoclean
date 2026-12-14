import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("two-phone mockup exports playable video", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const data = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const recorder = new MediaRecorder(canvas.captureStream(15), {
      mimeType: "video/webm",
    });
    const clip = new Promise<Blob>((resolve) => (recorder.ondataavailable = (event) => resolve(event.data)));
    recorder.start();
    for (let x = 0; x < 10; x++) {
      ctx.fillRect(10 * x, 0, 10, 50);
      await new Promise((resolve) => setTimeout(resolve, 70));
    }
    recorder.stop();
    return Array.from(new Uint8Array(await (await clip).arrayBuffer()));
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "clip.webm",
    mimeType: "video/webm",
    buffer: Buffer.from(data),
  });
  await page.getByRole("button", { name: "2 iPhones" }).click();
  await expect(page.locator("video")).toHaveCount(2);
  await expect
    .poll(() =>
      page
        .locator("video")
        .first()
        .evaluate((v: HTMLVideoElement) => v.readyState),
    )
    .toBeGreaterThan(1);
  const result = Promise.race([
    page.waitForEvent("download"),
    page.waitForEvent("dialog").then(async (dialog) => {
      await dialog.dismiss();
      throw new Error(dialog.message());
    }),
  ]);
  await page.getByRole("button", { name: /Export/ }).click();
  const file = await result;
  const bytes = await readFile(await file.path());
  const width = await page.evaluate(
    async (data) => {
      const video = document.createElement("video");
      video.muted = true;
      video.src = "data:video/" + data.ext + ";base64," + data.clip;
      await video.play();
      return video.videoWidth;
    },
    {
      ext: file.suggestedFilename().split(".").pop(),
      clip: bytes.toString("base64"),
    },
  );
  expect(width).toBeGreaterThan(0);
});

test("trim and manual zoom reach the video download", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const data = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const stream = canvas.captureStream(20);
    const rec = new MediaRecorder(stream, { mimeType: "video/webm" });
    const clip = new Promise<Blob>((resolve) => (rec.ondataavailable = (e) => resolve(e.data)));
    rec.start();
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = i < 7 || i >= 25 ? "red" : "#00ff00";
      ctx.fillRect(0, 0, 300, 150);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    rec.stop();
    return Array.from(new Uint8Array(await (await clip).arrayBuffer()));
  });
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "trim.webm", mimeType: "video/webm", buffer: Buffer.from(data) });
  const scrub = page.getByLabel("Playhead");
  await expect(scrub).toBeEnabled();
  await scrub.fill("0.60");
  await page.getByText("Set in", { exact: true }).click();
  await scrub.fill("1.05");
  await page.getByText("Set out", { exact: true }).click();
  await scrub.fill("0.80");
  await page.getByText("Zoom point", { exact: true }).click();
  await page.getByLabel("Zoom strength").fill("1.5");
  await expect
    .poll(() => page.locator("video").evaluate((v) => v.parentElement!.style.transform))
    .toContain("scale(1.5");
  await page.screenshot({ path: test.info().outputPath("timeline.png") });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export video/ }).click();
  const file = await download;
  const bytes = await readFile(await file.path());
  const result = await page.evaluate(
    async (data) => {
      const v = document.createElement("video");
      v.src = "data:video/" + data.ext + ";base64," + data.bytes;
      v.muted = true;
      const ended = new Promise<void>((resolve) => (v.onended = () => resolve()));
      await v.play();
      const ctx = document.createElement("canvas").getContext("2d")!;
      ctx.drawImage(v, 0, 0, 300, 150);
      const green = ctx.getImageData(150, 75, 1, 1).data[1];
      await ended;
      return { green, length: v.currentTime };
    },
    { bytes: bytes.toString("base64"), ext: file.suggestedFilename().split(".").pop() },
  );
  expect(result.length).toBeLessThan(0.85);
  expect(result.length).toBeGreaterThan(0.18);
  expect(result.green).toBeGreaterThan(210);
});
