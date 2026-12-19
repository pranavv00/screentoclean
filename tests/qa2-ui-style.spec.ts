import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("saved brand colors are available in the annotation color picker", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Brand kit" }).click();
  await page.getByLabel("New brand color").fill("#12ab34");
  await page.getByRole("button", { name: "Save brand color" }).click();
  await expect(page.getByRole("button", { name: "Remove brand color #12ab34" })).toBeVisible();
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Arrow", exact: true }).click();
  await expect(dialog.getByRole("group", { name: "Preset colors" })).toBeVisible();
  await dialog.screenshot({ path: info.outputPath("arrow-palette.png") });
  const colors = await dialog.locator("button").evaluateAll((buttons) =>
    buttons.map((b) => getComputedStyle(b).backgroundColor),
  );
  expect(colors).toContain("rgb(18, 171, 52)");
});

test("an arrow at half opacity has no darker overlap at the tip", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor", { waitUntil: "networkidle" });
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 400;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 600, 400);
    return c.toDataURL().split(",")[1];
  });
  await page.getByLabel("Media file").setInputFiles({
    name: "white.png", mimeType: "image/png", buffer: Buffer.from(png, "base64"),
  });
  await page.getByRole("group", { name: "Browser frame" }).getByText("None").click();
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Arrow", exact: true }).click();
  await dialog.getByLabel("Color", { exact: true }).fill("#000000");
  await dialog.getByLabel("Size", { exact: true }).fill("14");
  const box = (await dialog.locator("canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  await page.mouse.up();
  await dialog.getByLabel("Opacity").fill("50");
  await dialog.getByText("Done", { exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export", exact: true }).click(),
  ]);
  await download.saveAs(info.outputPath("opacity.png"));
  const darkest = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const ctx = document.createElement("canvas").getContext("2d")!;
    // Sample a single row through the arrow, well inside the white image.
    const width = Math.floor(img.width * 0.4);
    ctx.canvas.width = width;
    ctx.drawImage(img, Math.floor(img.width * 0.3), Math.floor(img.height / 2), width, 1, 0, 0, width, 1);
    const row = ctx.getImageData(0, 0, width, 1).data;
    return Math.min(...row.filter((_, i) => i % 4 === 0));
  }, (await readFile(await download.path())).toString("base64"));
  // Black composited once at 50% over white gives 127–128, with a little resampling tolerance.
  expect(darkest).toBeGreaterThanOrEqual(120);
});
