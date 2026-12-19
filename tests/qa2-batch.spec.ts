import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";

test("batch avoids overwriting a real suffixed filename when deduplicating stems", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  const images = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    return ["red", "green", "blue"].map((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return canvas.toDataURL(i === 1 ? "image/jpeg" : "image/png").split(",")[1];
    });
  });
  await page.getByRole("button", { name: "Image settings" }).click();
  await page.getByRole("button", { name: "Batch export…" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Screenshots to batch export").setInputFiles(
    ["shot.png", "shot.jpg", "shot-2.png"].map((name, i) => ({
      name, mimeType: i === 1 ? "image/jpeg" : "image/png", buffer: Buffer.from(images[i], "base64"),
    })),
  );
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download ZIP" }).click();
  const archive = info.outputPath("batch.zip");
  await (await download).saveAs(archive);
  execFileSync("unzip", ["-t", archive]);
  const names = execFileSync("unzip", ["-Z1", archive], { encoding: "utf8" }).trim().split("\n");
  expect(names).toHaveLength(3);
  expect(new Set(names).size, names.join(", ")).toBe(3);
});

test("releasing Cancel after completion does not start a second ZIP export", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await page.getByTitle("Image settings").click();
  await page.getByRole("button", { name: "Export all sizes…" }).click();
  const dialog = page.getByRole("dialog");
  const start = dialog.getByRole("button", { name: "Download ZIP" });
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  const downloads: string[] = [];
  page.on("download", file => downloads.push(file.suggestedFilename()));
  await start.click();
  await cancel.hover();
  await page.mouse.down();
  // A slow click straddles the end of the job. The press began on Cancel.
  await expect(start).toBeVisible({ timeout: 15_000 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  await dialog.screenshot({ path: info.outputPath("after-release.png") });
  await expect(dialog.getByRole("progressbar")).toHaveCount(0, { timeout: 300 });
  expect(downloads.length).toBeLessThanOrEqual(1);
});
