import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.beforeEach(async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
});

test("mobile upload and both settings panels are reachable", async ({ page }) => {
  for (const width of [320, 375, 768]) {
    await page.setViewportSize({ width, height: 720 });
    const prompt = page.getByText("Drag & drop a screenshot or video");
    await expect(prompt).toBeInViewport({ ratio: 1 });
    const chooser = page.waitForEvent("filechooser");
    await prompt.click();
    await chooser;
    for (const [name, control] of [
      ["Adjust", "Padding"],
      ["Style", "Presets"],
    ]) {
      const toggle = page.getByRole("button", { name, exact: true });
      await toggle.click();
      await expect(page.getByText(control, { exact: true })).toBeInViewport();
      await toggle.click();
    }
  }
});

test("background mode matches the preview", async ({ page }) => {
  const preview = page.locator("#screenshot-preview");
  await page.getByText("solid", { exact: true }).click();
  await expect(preview).toHaveCSS("background-image", "none");
  await page.locator("input[type=color]").fill("#ff0000");
  await expect(preview).toHaveCSS("background-color", "rgb(255, 0, 0)");
  await page.getByText("gradient", { exact: true }).click();
  await expect(preview).toHaveCSS("background-image", /gradient/);
});

for (const width of [375, 1280])
  test(`transparent PNG keeps alpha around visible media at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    const image = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "red";
      ctx.fillRect(0, 0, 300, 150);
      return canvas.toDataURL().split(",")[1];
    });
    await page.locator("input[type=file]").setInputFiles({
      name: "red.png",
      mimeType: "image/png",
      buffer: Buffer.from(image, "base64"),
    });
    await expect(page.locator("#screenshot-preview img")).toBeVisible();
    const style = page.getByRole("button", { name: "Style", exact: true });
    if (width === 375) await style.click();
    await page.getByText("transparent", { exact: true }).click();
    if (width === 375) await style.click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export", exact: true }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.png$/);
    const bytes = await readFile(await file.path());
    const pixels = await page.evaluate(async (data) => {
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      return [
        ctx.getImageData(0, 0, 1, 1).data[3],
        ...ctx.getImageData(img.width / 2, img.height / 2, 1, 1).data,
      ];
    }, bytes.toString("base64"));
    expect(pixels).toEqual([0, 255, 0, 0, 255]);
  });

test("mobile keyboard focus stays on visible controls", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const style = page.getByRole("button", { name: "Style", exact: true });
  await style.click();
  await page.keyboard.press("Tab");
  await expect
    .soft(page.getByRole("button", { name: "Backgrounds", exact: true }))
    .toBeFocused({ timeout: 500 });
  await page.keyboard.press("Escape");
  await expect.soft(style).toBeFocused({ timeout: 500 });
  await style.click();
  await page.keyboard.press("Escape");
  await expect(style).toHaveAttribute("aria-expanded", "false", {
    timeout: 500,
  });
});
