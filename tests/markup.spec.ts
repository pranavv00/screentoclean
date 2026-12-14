import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("pasted screenshot keeps opaque masks through layer edits and PNG export", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 320;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "red";
    ctx.fillRect(0, 0, 600, 320);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!)));
    const data = new DataTransfer();
    data.items.add(new File([blob], "example.png", { type: "image/png" }));
    window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data }));
  });
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  const dialog = page.getByRole("dialog");
  const canvas = dialog.locator("canvas");
  await expect(canvas).toBeVisible();
  async function draw(a: number, b: number) {
    const rect = (await canvas.boundingBox())!;
    await page.mouse.move(rect.x + rect.width * a, rect.y + rect.height * a);
    await page.mouse.down();
    await page.mouse.move(rect.x + rect.width * b, rect.y + rect.height * b);
    await page.mouse.up();
  }
  await draw(0.32, 0.68);
  await dialog.getByText("Undo", { exact: true }).click();
  await expect(dialog.getByText("Layers · 0")).toBeVisible();
  await dialog.getByText("Redo", { exact: true }).click();
  await dialog.getByText("Box", { exact: true }).click();
  await draw(0.1, 0.2);
  await dialog.getByTitle("Lower layer").click();
  await dialog.getByLabel("Layer name").fill("Border");
  await expect(dialog.getByText("Border")).toBeVisible();
  await dialog.getByText("Crop", { exact: true }).click();
  await draw(0.05, 0.95);
  await page.screenshot({ path: test.info().outputPath("markup.png") });
  await dialog.getByText("Done").click();
  const image = page.locator("#screenshot-preview img");
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeCloseTo(540, -1);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const file = await download;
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
    return [0.5, 0.7].map((x) => Array.from(ctx.getImageData(x * img.width, img.height / 2, 1, 1).data));
  }, bytes.toString("base64"));
  expect(pixels).toEqual([
    [0, 0, 0, 255],
    [255, 0, 0, 255],
  ]);
});

test("local OCR suggests and applies an email mask without external requests", async ({
  page,
  baseURL,
  context,
}) => {
  const external: string[] = [];
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.origin !== new URL(baseURL!).origin) external.push(url.origin);
  });
  await page.goto("/editor", { waitUntil: "networkidle" });
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 880;
    canvas.height = 240;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 880, 240);
    ctx.fillStyle = "black";
    ctx.font = "48px Arial";
    ctx.fillText("contact@example.com", 80, 130);
    return canvas.toDataURL().split(",")[1];
  });
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "sample.png", mimeType: "image/png", buffer: Buffer.from(image, "base64") });
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  await page.getByText("Scan for sensitive information").click();
  const result = page.getByRole("checkbox", { name: /Email/ });
  await expect(result).toBeChecked({ timeout: 15000 });
  await result.uncheck();
  await expect(page.getByText("Redact selected")).toBeDisabled();
  await result.check();
  await page.getByText("Redact all").click();
  await page.getByText("Done", { exact: true }).click();
  await expect
    .poll(() =>
      page.locator("#screenshot-preview img").evaluate((img: HTMLImageElement) => {
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        return Array.from(ctx.getImageData(145, 110, 1, 1).data);
      }),
    )
    .toEqual([0, 0, 0, 255]);
  expect(external).toEqual([]);
});
