import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function open(page: Page) {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 400;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 600, 400);
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "black";
    ctx.fillText("PIN 4821", 300, 208);
    return canvas.toDataURL().split(",")[1];
  });
  await page.getByLabel("Media file").setInputFiles({
    name: "pin.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await page.getByRole("group", { name: "Browser frame" }).getByText("None").click();
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  const dialog = page.getByRole("dialog");
  const canvas = dialog.locator("canvas");
  await expect(canvas).toBeVisible();
  async function drag(x: number, y: number, endX: number, endY: number) {
    const rect = (await canvas.boundingBox())!;
    const move = (u: number, v: number) =>
      page.mouse.move(rect.x + rect.width * u / 600, rect.y + rect.height * v / 400);
    await move(x, y);
    await page.mouse.down();
    await move(endX, endY);
    await page.mouse.up();
  }
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  return { dialog, button, drag };
}

async function exportPng(page: Page, name: string) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = await pending;
  await download.saveAs(test.info().outputPath(name));
  return readFile(await download.path());
}

// With the frame off, the PIN is centered in both the input and the downloaded image.
async function maxCenterChannel(page: Page, png: Buffer) {
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(image, image.width / 2 - 20, image.height / 2 - 10, 40, 20, 0, 0, 40, 20);
    const rgb = ctx.getImageData(0, 0, 40, 20).data.filter((_, i) => i % 4 !== 3);
    return Math.max(...rgb);
  }, png.toString("base64"));
}

for (const tool of ["Magnifier", "Blur", "Pixelate"]) {
  test(`${tool} must not reveal pixels covered by a locked redaction`, async ({ page }) => {
    const { dialog, button, drag } = await open(page);
    await button("Redact").click();
    await drag(230, 160, 370, 240);
    await dialog.getByTitle("Lock", { exact: true }).click();
    await expect(button("Locked · Redact 1")).toBeVisible();
    await dialog.locator("canvas").screenshot({ path: test.info().outputPath("masked.png") });
    await button("Done").click();
    expect(await maxCenterChannel(page, await exportPng(page, "before.png"))).toBe(0);
    await page.getByRole("button", { name: /Crop, annotate/ }).click();
    await button(tool).click();
    await drag(150, 50, 450, 350);
    await expect(dialog.getByText("Layers · 2")).toBeVisible();
    await button("Done").click();
    expect(await maxCenterChannel(page, await exportPng(page, "export.png"))).toBe(0);
  });
}

test("Spotlight color and size selections must affect the downloaded image", async ({ page }) => {
  const { dialog, button, drag } = await open(page);
  await page.keyboard.press("s");
  await button("Color #111111").click();
  await button("S").click();
  await drag(230, 160, 370, 240);
  await button("Done").click();
  const before = await exportPng(page, "before.png");
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  await button("Spotlight 1").click();
  await button("Color #ff405c").click();
  await dialog.getByRole("slider", { name: "Size" }).fill("60");
  await expect(button("Color #ff405c")).toHaveAttribute("aria-pressed", "true");
  await dialog.screenshot({ path: test.info().outputPath("controls.png") });
  await button("Done").click();
  const after = await exportPng(page, "after.png");
  expect(after.equals(before)).toBe(false);
});

test("keyboard undo restores a layer immediately after clicking Delete layer", async ({ page }) => {
  const { dialog, button, drag } = await open(page);
  await page.keyboard.press("b");
  await drag(100, 100, 270, 215);
  await expect(dialog.getByText("Layers · 1")).toBeVisible();
  await dialog.getByTitle("Delete layer").click();
  await expect(dialog.getByText("Layers · 0")).toBeVisible();
  await expect(button("Undo")).toBeEnabled();
  await page.keyboard.press("Control+z");
  await expect(dialog.getByText("Layers · 1")).toBeVisible();
});

test("new Step markers stay distinct after deleting an earlier step", async ({ page }) => {
  const { dialog, button, drag } = await open(page);
  await button("Step").click();
  await drag(100, 100, 100, 100);
  await drag(300, 100, 300, 100);
  await button("Step 1").click();
  await dialog.getByTitle("Delete layer").click();
  await button("Step").click();
  await drag(500, 100, 500, 100);
  await expect(dialog.getByText("Layers · 2")).toBeVisible();
  await dialog.screenshot({ path: test.info().outputPath("steps.png") });
  await button("Done").click();
  await exportPng(page, "export.png");
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  await expect(dialog.getByText("Layers · 2")).toBeVisible();
  expect(await button("Step 2").count()).toBeLessThan(2);
});

test("a wide Magnifier should not intercept selection far outside its circle", async ({ page }) => {
  const { button, drag, dialog } = await open(page);
  await button("Step").click();
  await drag(160, 100, 160, 100);
  await button("Magnifier").click();
  await drag(60, 60, 540, 140);
  await button("Select").click();
  await drag(160, 100, 160, 100);
  await dialog.screenshot({ path: test.info().outputPath("selection.png") });
  await expect(button("Step 1")).toHaveAttribute("aria-pressed", "true");
});
