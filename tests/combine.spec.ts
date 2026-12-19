import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import axe from "axe-core";

declare global {
  interface Window {
    axe: typeof axe;
  }
}

type Rgb = [number, number, number];
const RED: Rgb = [255, 0, 0];
const GREEN: Rgb = [0, 200, 0];
const BLUE: Rgb = [0, 0, 255];
const WHITE: Rgb = [255, 255, 255];

/** A PNG made in the page: a solid colour, or horizontal stripes of `stripe` rows taken from `rows` starting at `from`. */
async function png(page: Page, name: string, width: number, height: number, fill: Rgb | { from: number }) {
  const data = await page.evaluate(
    ({ width, height, fill }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d")!;
      if (Array.isArray(fill)) {
        context.fillStyle = `rgb(${fill.join(",")})`;
        context.fillRect(0, 0, width, height);
      } else {
        for (let y = 0; y < height; y++) {
          const stripe = Math.floor((y + fill.from) / 10);
          context.fillStyle = `rgb(${(stripe * 47) % 256},${(stripe * 89 + 30) % 256},${(stripe * 131 + 60) % 256})`;
          context.fillRect(0, y, width, 1);
        }
      }
      return canvas.toDataURL("image/png").split(",")[1];
    },
    { width, height, fill },
  );
  return { name, mimeType: "image/png", buffer: Buffer.from(data, "base64") };
}

async function open(page: Page) {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Combine screenshots" }).click();
  const dialog = page.getByRole("dialog", { name: "Combine screenshots" });
  await expect(dialog).toBeVisible();
  return dialog;
}

const size = (dialog: Locator, width: number, height: number) =>
  expect(dialog.getByRole("status")).toContainText(`${width} × ${height} px`);

/** Pixels of the preview at the given points, plus its natural size. */
function read(dialog: Locator, points: [number, number][] = [], box?: [number, number, number, number]) {
  return dialog.getByRole("img", { name: "Preview of the combined image" }).evaluate(
    async (img: HTMLImageElement, { points, box }) => {
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const context = canvas.getContext("2d")!;
      context.drawImage(img, 0, 0);
      const at = ([x, y]: number[]) => Array.from(context.getImageData(x, y, 1, 1).data.slice(0, 3));
      let rows: number[][] = [];
      if (box) {
        const data = context.getImageData(box[0], box[1], box[2], box[3]).data;
        rows = [];
        for (let i = 0; i < data.length; i += 4) rows.push([data[i], data[i + 1], data[i + 2]]);
      }
      return { width: img.naturalWidth, height: img.naturalHeight, colours: points.map(at), box: rows };
    },
    { points, box },
  );
}

const near = (a: number[], b: number[], tolerance = 8) => a.every((value, i) => Math.abs(value - b[i]) <= tolerance);

test("row, column and grid put each image where the layout says", async ({ page }) => {
  const dialog = await open(page);
  await expect(dialog.locator("#combine-files")).toBeFocused();
  await dialog.locator("#combine-files").setInputFiles([
    await png(page, "red.png", 100, 80, RED),
    await png(page, "green.png", 100, 80, GREEN),
    await png(page, "blue.png", 100, 80, BLUE),
  ]);

  await size(dialog, 348, 80);
  let result = await read(dialog, [[50, 40], [174, 40], [298, 40], [112, 40]]);
  expect(result.colours.map((c, i) => near(c, [RED, GREEN, BLUE, WHITE][i]))).toEqual([true, true, true, true]);

  await dialog.getByLabel("Layout").selectOption("column");
  await size(dialog, 100, 288);
  result = await read(dialog, [[50, 40], [50, 144], [50, 248]]);
  expect(result.colours.map((c, i) => near(c, [RED, GREEN, BLUE][i]))).toEqual([true, true, true]);

  await dialog.getByLabel("Layout").selectOption("grid");
  await size(dialog, 224, 184);
  result = await read(dialog, [[50, 40], [174, 40], [50, 144], [174, 144]]);
  expect(result.colours.map((c, i) => near(c, [RED, GREEN, BLUE, WHITE][i]))).toEqual([true, true, true, true]);
});

test("before/after shows both captions and a divider", async ({ page }) => {
  const dialog = await open(page);
  await dialog.locator("#combine-files").setInputFiles([await png(page, "a.png", 200, 150, RED), await png(page, "b.png", 200, 150, BLUE)]);
  await dialog.getByLabel("Layout").selectOption("before-after");
  await dialog.getByLabel("Divider").check();
  await dialog.getByLabel("Second caption").fill("Fixed");
  await size(dialog, 424, 150);
  await expect
    .poll(async () => {
      const { colours } = await read(dialog, [[212, 75]]);
      return near(colours[0], [0x11, 0x18, 0x27], 12);
    })
    .toBe(true);
  for (const [x, base] of [[0, RED], [224, BLUE]] as const) {
    const { box } = await read(dialog, [], [x + 6, 6, 40, 18]);
    const ink = box.filter((pixel) => !near(pixel, base, 40));
    const text = box.filter((pixel) => near(pixel, WHITE, 60));
    expect(ink.length, `label at ${x}`).toBeGreaterThan(200);
    expect(text.length, `caption text at ${x}`).toBeGreaterThan(5);
  }
  const { colours } = await read(dialog, [[100, 120], [324, 120]]);
  expect(near(colours[0], RED) && near(colours[1], BLUE)).toBe(true);
});

test("stitch trims the shared 80px band and the seam matches the source", async ({ page }) => {
  const dialog = await open(page);
  // One 200×400 striped page captured twice: rows 0–239 and rows 160–399.
  await dialog.locator("#combine-files").setInputFiles([
    await png(page, "top.png", 200, 240, { from: 0 }),
    await png(page, "bottom.png", 200, 240, { from: 160 }),
  ]);
  await dialog.getByLabel("Layout").selectOption("stitch");
  await expect(dialog.getByText("Detected overlap: 80 px")).toBeVisible();
  await size(dialog, 200, 400);
  const source = (await png(page, "page.png", 200, 400, { from: 0 })).buffer.toString("base64");
  const ys = [0, 150, 230, 239, 240, 241, 250, 320, 399];
  const expected = await page.evaluate(
    async ({ data, ys }) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 200;
      canvas.height = 400;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      return ys.map((y) => Array.from(context.getImageData(100, y, 1, 1).data.slice(0, 3)));
    },
    { data: source, ys },
  );
  const { colours } = await read(dialog, ys.map((y) => [100, y]));
  colours.forEach((colour, i) => expect(near(colour, expected[i], 2), `row ${ys[i]}`).toBe(true));

  await dialog.getByLabel("Trim overlap").uncheck();
  await expect(dialog.getByText("Overlap trimming is off.")).toBeVisible();
  await size(dialog, 200, 480);
});

test("reorder and remove change the result; palette command opens the dialog", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Commands (⌘/Ctrl K)" }).click();
  await page.getByLabel("Search commands").fill("combine screenshots");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Combine screenshots" });
  await expect(dialog).toBeVisible();
  await dialog.locator("#combine-files").setInputFiles([
    await png(page, "red.png", 100, 80, RED),
    await png(page, "green.png", 100, 80, GREEN),
    await png(page, "blue.png", 100, 80, BLUE),
  ]);
  await size(dialog, 348, 80);

  await dialog.getByRole("button", { name: "Move green.png up" }).click();
  await expect.poll(async () => (await read(dialog, [[50, 40]])).colours[0]).toEqual(GREEN);
  let { colours } = await read(dialog, [[50, 40], [174, 40], [298, 40]]);
  expect(colours.map((c, i) => near(c, [GREEN, RED, BLUE][i]))).toEqual([true, true, true]);

  await dialog.getByRole("button", { name: "Remove red.png" }).click();
  await size(dialog, 224, 80);
  ({ colours } = await read(dialog, [[50, 40], [174, 40]]));
  expect(colours.map((c, i) => near(c, [GREEN, BLUE][i]))).toEqual([true, true]);
  await expect(dialog.getByRole("list", { name: "Screenshots in order" }).getByRole("listitem")).toHaveCount(2);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("the 8-image cap and the pixel cap show a notice instead of failing", async ({ page }) => {
  const dialog = await open(page);
  const files = [];
  for (let i = 0; i < 9; i++) files.push(await png(page, `shot-${i}.png`, 40, 30, [i * 25, 100, 200]));
  await dialog.locator("#combine-files").setInputFiles(files);
  await expect(dialog.getByRole("status")).toContainText("Up to 8 screenshots can be combined; 1 left out.");
  await expect(dialog.getByRole("list", { name: "Screenshots in order" }).getByRole("listitem")).toHaveCount(8);

  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Combine screenshots" }).click();
  const wide = [];
  for (let i = 0; i < 3; i++) wide.push(await png(page, `wide-${i}.png`, 6000, 60, [RED, GREEN, BLUE][i]));
  await dialog.locator("#combine-files").setInputFiles(wide);
  await expect(dialog.getByRole("status")).toContainText("to stay within 16,384 px per side");
  const { width } = await read(dialog);
  expect(width).toBeLessThanOrEqual(16384);
  expect(width).toBeGreaterThan(16000);
});

test("Use in editor loads the combined image and the export contains it", async ({ page }) => {
  const dialog = await open(page);
  await dialog.locator("#combine-files").setInputFiles([await png(page, "red.png", 200, 160, RED), await png(page, "green.png", 200, 160, GREEN)]);
  await size(dialog, 424, 160);
  await dialog.getByRole("button", { name: "Use in editor" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Combine screenshots" })).toBeFocused();

  const media = page.locator("#screenshot-preview img").first();
  await expect(media).toBeVisible();
  const natural = await media.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  });
  expect(natural).toEqual([424, 160]);
  await expect(page.getByLabel("Project name", { exact: true })).toHaveValue("Combined screenshots");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const bytes = await readFile(await (await download).path());
  expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
  const counts = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let red = 0;
    let green = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 240 && pixels[i + 1] < 15 && pixels[i + 2] < 15) red++;
      else if (pixels[i] < 15 && Math.abs(pixels[i + 1] - 200) < 15 && pixels[i + 2] < 15) green++;
    }
    return { red, green };
  }, bytes.toString("base64"));
  expect(counts.red).toBeGreaterThan(10000);
  expect(counts.green).toBeGreaterThan(10000);
});

test("375px layout has no overlapping controls and no axe violations with the dialog open", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
  const dialog = await open(page);
  await dialog.locator("#combine-files").setInputFiles([
    await png(page, "a-very-long-screenshot-file-name-from-a-phone.png", 200, 150, RED),
    await png(page, "b.png", 200, 150, BLUE),
  ]);
  await dialog.getByLabel("Layout").selectOption("before-after");
  await expect(dialog.getByRole("img", { name: "Preview of the combined image" })).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));

  const boxes = await dialog.locator("input, select, textarea, button").evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { name: element.getAttribute("aria-label") || element.closest("label")?.textContent || element.textContent, x: rect.x, y: rect.y, w: rect.width, h: rect.height };
    }),
  );
  expect(boxes.length).toBeGreaterThan(12);
  const dialogBox = (await dialog.boundingBox())!;
  for (const [i, a] of boxes.entries()) {
    expect(a.w, `${a.name} has width`).toBeGreaterThan(0);
    expect(a.x, `${a.name} inside dialog`).toBeGreaterThanOrEqual(dialogBox.x - 1);
    expect(a.x + a.w, `${a.name} inside dialog`).toBeLessThanOrEqual(dialogBox.x + dialogBox.width + 1);
    for (const b of boxes.slice(i + 1)) {
      const overlap = a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
      expect(overlap, `${a.name} overlaps ${b.name}`).toBe(false);
    }
  }

  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () =>
    (await window.axe.run()).violations.map((rule) => [rule.id, rule.nodes.map((node) => node.target)]),
  );
  expect(violations).toEqual([]);
  await page.close();
});
