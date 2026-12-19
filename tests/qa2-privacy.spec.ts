import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

import { findSensitive } from "../src/lib/redact";

test.setTimeout(90_000);

async function scan(page: Page, lines: string[]) {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.evaluate(async (lines) => {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = Math.max(360, lines.length * 70 + 50);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#880000";
    ctx.font = "32px Arial";
    lines.forEach((line, i) => ctx.fillText(line, 45, 65 + i * 70));
    const data = new DataTransfer();
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!)));
    data.items.add(new File([blob], "sensitive.png", { type: "image/png" }));
    window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data }));
  }, lines);
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Scan for sensitive information").click();
  await expect(dialog.getByText(/Review the highlighted|No matches found|Could not scan/)).toBeVisible({
    timeout: 65000,
  });
  await dialog.screenshot({ path: test.info().outputPath("scan.png") });
  return dialog;
}

async function exportMasks(page: Page, name: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Redact all selected").click();
  await dialog.getByText("Done", { exact: true }).click();
  // Remove the red browser traffic light so only leaked source glyphs can count.
  await page.getByRole("group", { name: "Browser frame" }).getByRole("button", { name: "None" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const png = await download;
  await png.saveAs(test.info().outputPath(name + ".png"));
  const bytes = await readFile(await png.path());
  return page.evaluate(
    async ({ data, name }) => {
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      // Only inspect the first number. The word “and” between the numbers should stay visible.
      const pixels = ctx.getImageData(0, 0, name === "cards" ? img.width * 0.4 : img.width, img.height).data;
      let red = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] > 100 && pixels[i + 1] < 40 && pixels[i + 2] < 40) red++;
      return red;
    },
    { data: bytes.toString("base64"), name },
  );
}

test("Private key recognizes a PEM header when OCR separates its leading dashes", async ({ page }) => {
  const dialog = await scan(page, [
    "-----BEGIN RSA PRIVATE KEY-----",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef",
    "ghijklmnopqrstuvwxyzABCDEFGHIJKL",
    "-----END RSA PRIVATE KEY-----",
  ]);
  await expect(dialog.getByRole("checkbox", { name: /Private key/ })).toBeChecked();
});

test("Private key masks cover payload lines even when the token detector does not match", () => {
  // A synthetic wrapped payload. Supply perfect OCR to isolate mask selection from recognition.
  const lines = [
    "-----BEGIN RSA PRIVATE KEY-----",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef",
    "ghijklmnopqrstuvwxyzABCDEFGHIJKL",
    "-----END RSA PRIVATE KEY-----",
  ].map((text, i) => ({ text, words: [], bbox: { x0: 20, x1: 500, y0: 20 + i * 50, y1: 40 + i * 50 } }));
  const masks = findSensitive(lines, 600, 240).filter((m) => m.detector === "private-key");
  expect(masks.length).toBeGreaterThan(0);
  for (const { bbox } of lines.slice(1, 3)) {
    expect(
      masks.some((m) => m.x <= bbox.x0 && m.x + m.w >= bbox.x1 && m.y <= bbox.y0 && m.y + m.h >= bbox.y1),
      JSON.stringify(masks),
    ).toBe(true);
  }
});

test("Redact all covers the first of two grouped card numbers on one line", async ({ page }) => {
  const dialog = await scan(page, ["4242 4242 4242 4242 and 5555 5555 5555 4444"]);
  await expect(dialog.getByRole("checkbox", { name: /Card number/ })).toBeChecked();
  expect(await exportMasks(page, "cards")).toBe(0);
});

test("a labelled password mask covers the full quoted passphrase", async ({ page }) => {
  const dialog = await scan(page, ['password: "correct horse battery staple"']);
  await expect(dialog.getByRole("checkbox", { name: /Labelled secret/ })).toBeChecked();
  expect(await exportMasks(page, "passphrase")).toBe(0);
});
