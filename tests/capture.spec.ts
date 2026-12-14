import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("unsupported recording explains how to proceed", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.evaluate(() => Object.defineProperty(navigator, "mediaDevices", { value: undefined }));
  await page.getByText("Record Screen", { exact: true }).click();
  await expect(page.getByRole("complementary", { name: "Adjustments" }).getByRole("alert")).toContainText(
    "import a video",
  );
});

test("recording permission denial leaves the editor usable", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    const denied = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
    Object.defineProperty(navigator, "mediaDevices", {value:{getDisplayMedia:denied}});
    if (navigator.mediaDevices.getDisplayMedia!==denied) throw new Error("Permission fixture did not install");
  });
  await page.getByText("Record Screen", { exact: true }).click();
  await expect(page.getByRole("complementary", { name: "Adjustments" }).getByRole("alert")).toContainText(
    /permission denied|import a video/,
  );
  await expect(page.getByText("Record Screen", { exact: true })).toBeEnabled();
});

test("capture fixture saves, releases tracks and exports audible media", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "WebM capture fixture requires Chromium");
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    navigator.mediaDevices.getDisplayMedia = async (options) => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d")!;
      const out = canvas.captureStream(20);
      if (options?.audio) {
        const ac = new AudioContext();
        await ac.resume();
        const tone = ac.createOscillator();
        const dest = ac.createMediaStreamDestination();
        tone.connect(dest);
        tone.start();
        out.addTrack(dest.stream.getAudioTracks()[0]);
      }
      let i = 0;
      const timer = setInterval(() => {
        ctx.fillRect(i++, 0, 10, 40);
        if (out.getTracks().every((track) => track.readyState === "ended")) {
          clearInterval(timer);
          document.body.dataset.released = "true";
        }
      }, 40);
      return out;
    };
  });
  await page.getByRole("combobox", { name: "Audio" }).selectOption("shared");
  await page.getByText("Record Screen", { exact: true }).click();
  await page.getByText(/Stop Recording 00:01/).click();
  await expect(page.locator("body")).toHaveAttribute("data-released", "true");
  await page.getByTitle("Unmute", { exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export video/ }).click();
  const file = await pending;
  const bytes = await readFile(await file.path());
  const peak = await page.evaluate(async (data) => {
    const context = new AudioContext();
    const samples = await context.decodeAudioData(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer);
    await context.close();
    return samples.getChannelData(0).reduce((peak, x) => Math.max(peak, Math.abs(x)), 0);
  }, bytes.toString("base64"));
  expect(peak).toBeGreaterThan(0.1);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Local projects" }).click();
  await expect(page.getByText("Screen recordings", { exact: true })).toBeVisible();
});
