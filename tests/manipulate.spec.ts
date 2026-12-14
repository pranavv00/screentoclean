import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function openBoard(page: Page) {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 400;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 600, 400);
    return canvas.toDataURL().split(",")[1];
  });
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "red.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  const dialog = page.getByRole("dialog");
  const canvas = dialog.locator("canvas");
  await expect(canvas).toBeVisible();
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  async function drag(x: number, y: number, toX: number, toY: number) {
    const rect = (await canvas.boundingBox())!;
    const go = (a: number, b: number) =>
      page.mouse.move(
        Math.round(rect.x + (a * rect.width) / 600),
        Math.round(rect.y + (b * rect.height) / 400),
        { steps: 5 },
      );
    await go(x, y);
    await page.mouse.down();
    await go(toX, toY);
    await page.mouse.up();
  }
  return { dialog, button, canvas, drag };
}

test("snap, resize and nudge a mask, then reopen and verify the exported pixels", async ({ page }) => {
  const { button, drag, dialog } = await openBoard(page);
  await drag(40, 40, 140, 120);
  await button("Select").click();
  await drag(90, 80, 298, 202);
  const x = dialog.getByRole("spinbutton", { name: "X", exact: true });
  await expect(x).toHaveValue("250");
  await drag(350, 240, 410, 270);
  await page.screenshot({ path: test.info().outputPath("handles.png") });
  const width = dialog.getByRole("spinbutton", { name: "W", exact: true });
  const resized = await width.inputValue();
  expect(Math.abs(Number(resized) - 160)).toBeLessThanOrEqual(1);
  await page.keyboard.press("Shift+ArrowRight");
  await expect(x).toHaveValue("260");
  await button("Undo").click();
  await button("Undo").click();
  await button("Redo").click();
  await button("Done").click();
  await page.getByRole("button", { name: "Local projects" }).click();
  await dialog.getByText("Save project locally").click();
  await expect(dialog.getByText("Untitled project")).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Local projects" }).click();
  await dialog.getByText("Untitled project").click();
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  await button("Redact 1").click();
  await expect(x).toHaveValue("250");
  await expect(width).toHaveValue(resized);
  await button("Done").click();
  await page.getByRole("group", { name: "Browser frame" }).getByText("None").click();
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const bytes = await readFile(await (await pending).path());
  const pixels = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 400;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(image, 0, 0, 600, 400);
    return [120, 300, 365].map((x) => Array.from(ctx.getImageData(x, 200, 1, 1).data));
  }, bytes.toString("base64"));
  expect(pixels).toEqual([
    [255, 0, 0, 255],
    [0, 0, 0, 255],
    [0, 0, 0, 255],
  ]);
});

test("align, distribute and move grouped layers without moving a locked mask", async ({ page }) => {
  const { button, dialog, drag } = await openBoard(page);
  await drag(30, 30, 90, 90);
  await dialog.getByTitle("Lock", { exact: true }).click();
  await button("Box").click();
  await drag(150, 120, 200, 170);
  await drag(240, 200, 290, 250);
  await drag(450, 260, 500, 310);
  await button("Select").click();
  await button("Box 2").click();
  await button("Box 3").click({ modifiers: ["Shift"] });
  await button("Box 4").click({ modifiers: ["Shift"] });
  await button("Top").click();
  await button("Space horizontally").click();
  await button("Group").click();
  await drag(175, 145, 175, 215);
  await expect(button("Ungroup")).toBeVisible();
  await button("Ungroup").click();
  await button("Box 3").click();
  const x = dialog.getByRole("spinbutton", { name: "X", exact: true });
  const y = dialog.getByRole("spinbutton", { name: "Y", exact: true });
  expect(Math.abs(+(await x.inputValue()) - 300)).toBeLessThanOrEqual(1);
  expect(Math.abs(+(await y.inputValue()) - 190)).toBeLessThanOrEqual(1);
  await drag(50, 50, 320, 270);
  await expect(x).toBeDisabled();
  expect(Math.abs(+(await x.inputValue()) - 30)).toBeLessThanOrEqual(1);
  await page.keyboard.press("Delete");
  await expect(dialog.getByText("Layers · 4")).toBeVisible();
});

test("rotate a box, cancel a move, add pen, line and numbered steps", async ({ page }) => {
  const { button, dialog, drag, canvas } = await openBoard(page);
  await button("Box").click();
  await drag(100, 100, 220, 180);
  await drag(160, 76, 240, 140);
  const angle = dialog.getByLabel("Rotation");
  expect(Math.abs(+(await angle.inputValue()) - 90)).toBeLessThanOrEqual(1);
  await page.keyboard.press("v");
  const rect = (await canvas.boundingBox())!;
  await page.mouse.move(rect.x + 155, rect.y + 140);
  await page.mouse.down();
  await page.mouse.move(rect.x + 222, rect.y + 210);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  expect(
    Math.abs(+(await dialog.getByRole("spinbutton", { name: "X", exact: true }).inputValue()) - 100),
  ).toBeLessThanOrEqual(1);
  await button("Pen").click();
  await drag(260, 130, 295, 220);
  await button("Line").click();
  await drag(80, 300, 390, 300);
  await button("Step").click();
  await drag(410, 130, 410, 130);
  await drag(490, 230, 490, 230);
  await expect(button("Step 2")).toBeVisible();
  await button("Done").click();
  const img = page.locator("#screenshot-preview img");
  await expect(img).toBeVisible();
  const rgba = await img.evaluate((el: HTMLImageElement) => {
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 400;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(el, 0, 0);
    return [
      [120, 300],
      [425, 130],
      [276, 171],
      [120, 140],
    ].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[1]);
  });
  for (const green of rgba) expect(green).toBeGreaterThan(15);
});

test("image transforms preserve solid redaction and exact export size", async ({ page }) => {
  const { button, drag } = await openBoard(page);
  await drag(60, 40, 180, 120);
  await drag(240, 160, 360, 240);
  await button("Done").click();
  await page.getByText("Image adjustments", { exact: true }).click();
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("90° right");
  await click("Flip X");
  await page.getByRole("slider", { name: "Saturation", exact: true }).fill("0");
  await page.getByRole("slider", { name: "Opacity", exact: true }).fill("50");
  const preview = page.locator("#screenshot-preview img");
  await expect
    .poll(() =>
      preview.evaluateAll((images) => {
        const image = images[0] as HTMLImageElement;
        if (image?.naturalWidth !== 400 || image.naturalHeight !== 600) return null;
        const c = document.createElement("canvas");
        c.width = 400;
        c.height = 600;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        const [r, g, b, a] = ctx.getImageData(300, 400, 1, 1).data;
        return [
          Array.from(ctx.getImageData(80, 120, 1, 1).data),
          r === g && g === b && Math.abs(r - 54) <= 2,
          Math.abs(a - 128) <= 1,
        ];
      }),
    )
    .toEqual([[0, 0, 0, 255], true, true]);
  await page.screenshot({ path: test.info().outputPath("transforms.png") });
  await page.getByRole("group", { name: "Browser frame" }).getByText("None").click();
  await page.getByText("Custom canvas", { exact: true }).click();
  await page.getByLabel("Canvas width").fill("801");
  await page.getByLabel("Canvas height").fill("543");
  await click("Apply dimensions");
  const pending = page.waitForEvent("download");
  await click("Export");
  const bytes = await readFile(await (await pending).path());
  expect(
    await page.evaluate(async (data) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      return [image.naturalWidth, image.naturalHeight, ...ctx.getImageData(400, 271, 1, 1).data];
    }, bytes.toString("base64")),
  ).toEqual([801, 543, 0, 0, 0, 255]);
  await click("Reset image");
  await expect(preview).toHaveJSProperty("naturalWidth", 600);
});
