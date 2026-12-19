import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

// The middle third of this large, uniformly coloured card is well inside every edge.
async function centralRange(page: Page, bytes: Buffer) {
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(image.width / 3);
    canvas.height = Math.floor(image.height / 3);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, -canvas.width, -canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let min = 255, max = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      min = Math.min(min, pixels[i]);
      max = Math.max(max, pixels[i]);
    }
    return { min, max };
  }, bytes.toString("base64"));
}

test("3D tilt preserves uniform translucent pixels without drawing a triangular grid", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 850;
    canvas.height = 500;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#00000080";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL().split(",")[1];
  });
  await page.locator("#media-file").setInputFiles({
    name: "translucent.png", mimeType: "image/png", buffer: Buffer.from(data, "base64"),
  });
  await page.getByText("solid", { exact: true }).click();
  await page.getByLabel("Background color").fill("#ffffff");
  await page.getByRole("button", { name: "None", exact: true }).first().click();
  await page.getByLabel("Shadow Blur in pixels").fill("0");
  await page.getByRole("button", { name: "Shadow", exact: true }).click();
  await page.getByLabel("Shadow offset").fill("0");
  await page.getByRole("button", { name: "3D tilt" }).click();
  await page.getByRole("button", { name: "Isometric", exact: true }).click();
  const preview = await page.locator("#screenshot-preview").screenshot({
    path: info.outputPath("preview.png"), animations: "disabled",
  });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const file = await download;
  await file.saveAs(info.outputPath("export.png"));
  const expected = await centralRange(page, preview);
  const actual = await centralRange(page, await readFile(await file.path()));
  expect(expected.max - expected.min).toBeLessThanOrEqual(1);
  expect(actual.min, JSON.stringify({ expected, actual })).toBeGreaterThanOrEqual(expected.min - 1);
});
