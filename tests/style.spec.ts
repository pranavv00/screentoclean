import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

type Rgba = [number, number, number, number];

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
});

async function solid(page: Page, color: string) {
  await page.getByText("solid", { exact: true }).click();
  await page.getByLabel("Background color").fill(color);
}

/** Exports a PNG and returns its size plus a pixel reader working in exported pixels. */
async function exportPng(page: Page) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const bytes = await readFile(await (await download).path());
  expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
  const data = bytes.toString("base64");
  const size = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    return { width: image.width, height: image.height };
  }, data);
  const pixels = (points: [number, number][]) =>
    page.evaluate(
      async ({ data, points }) => {
        const image = new Image();
        image.src = "data:image/png;base64," + data;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        return points.map(([x, y]) => Array.from(ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data));
      },
      { data, points },
    ) as Promise<Rgba[]>;
  const region = (x: number, y: number, w: number, h: number) =>
    page.evaluate(
      async ({ data, x, y, w, h }) => {
        const image = new Image();
        image.src = "data:image/png;base64," + data;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        const pixels = ctx.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h)).data;
        const found: number[][] = [];
        for (let i = 0; i < pixels.length; i += 4) found.push([pixels[i], pixels[i + 1], pixels[i + 2]]);
        return found;
      },
      { data, x, y, w, h },
    );
  return { ...size, pixels, region };
}

const near = (actual: Rgba, expected: number[], tolerance = 12) =>
  expected.every((value, index) => Math.abs(actual[index] - value) <= tolerance);

test("social size presets export exact pixel canvases", async ({ page }) => {
  await page.getByLabel("Social size").selectOption({ label: "Open Graph · 1200×630" });
  await expect(page.getByText("Canvas · 1200 × 630")).toBeVisible();
  const { width, height } = await exportPng(page);
  expect([width, height]).toEqual([1200, 630]);
  await page.getByLabel("Social size").selectOption({ label: "Instagram story · 1080×1920" });
  const story = await exportPng(page);
  expect([story.width, story.height]).toEqual([1080, 1920]);
});

test("custom gradient builder paints preview and export", async ({ page }) => {
  await page.getByText("Custom gradient").click();
  await page.getByLabel("Gradient start color").fill("#ff0000");
  await page.getByLabel("Gradient end color").fill("#0000ff");
  await page.getByLabel("Gradient angle").fill("90");
  const preview = page.locator("#screenshot-preview");
  await expect(preview).toHaveCSS("background-image", /linear-gradient\(90deg, rgb\(255, 0, 0\).*rgb\(0, 0, 255\)/);
  const out = await exportPng(page);
  const [left, right] = await out.pixels([
    [1, out.height / 2],
    [out.width - 2, out.height / 2],
  ]);
  expect(near(left, [255, 0, 0], 20)).toBe(true);
  expect(near(right, [0, 0, 255], 20)).toBe(true);
});

test("shuffle changes the style in one undo step", async ({ page }) => {
  const preview = page.locator("#screenshot-preview");
  const before = await preview.evaluate((el) => getComputedStyle(el).backgroundImage);
  let after = before;
  for (let i = 0; i < 5 && after === before; i++) {
    await page.getByRole("button", { name: "Shuffle style" }).click();
    after = await preview.evaluate((el) => getComputedStyle(el).backgroundImage);
  }
  expect(after).not.toBe(before);
  await page.getByTitle("Undo").click();
  await expect(preview).not.toHaveCSS("background-image", after);
});

test("watermark renders in preview and in the exported PNG", async ({ page }) => {
  await solid(page, "#000000");
  await page.getByRole("button", { name: "Watermark" }).click();
  await page.getByLabel("Watermark text").fill("WWWW");
  await page.getByLabel("Watermark position").selectOption("tl");
  await page.getByLabel("Watermark color").fill("#00ff00");
  await page.getByLabel("Watermark size").fill("40");
  await expect(page.getByTestId("watermark")).toHaveText("WWWW");
  const out = await exportPng(page);
  const scale = out.width / (await page.locator("#screenshot-preview").evaluate((el: HTMLElement) => el.offsetWidth));
  const greens = (await out.region(0, 0, 200 * scale, 70 * scale)).filter(
    ([r, g, b]) => g > 200 && r < 80 && b < 80,
  );
  expect(greens.length).toBeGreaterThan(200);
  // Nothing green in the opposite corner.
  const other = (await out.region(out.width - 200 * scale, out.height - 70 * scale, 200 * scale, 70 * scale)).filter(
    ([r, g, b]) => g > 200 && r < 80 && b < 80,
  );
  expect(other.length).toBe(0);
});

test("border is drawn around the screenshot in the export", async ({ page }) => {
  await solid(page, "#000000");
  await page.getByRole("button", { name: "None", exact: true }).first().click();
  await page.getByLabel("Shadow Blur in pixels").fill("0");
  await page.getByRole("button", { name: "Border" }).click();
  await page.getByLabel("Border color").fill("#0000ff");
  await page.getByLabel("Border width").fill("12");
  await expect(page.getByTestId("screenshot-border")).toHaveCSS("border-left-width", "12px");
  const box = await page.evaluate(() => {
    const preview = document.getElementById("screenshot-preview")!;
    const frame = preview.querySelector("img")!.parentElement!;
    const p = preview.getBoundingClientRect();
    const f = frame.getBoundingClientRect();
    return { left: f.left - p.left, top: f.top - p.top, width: f.width, height: f.height, preview: p.width };
  });
  const out = await exportPng(page);
  const scale = out.width / box.preview;
  const [edge, outside] = await out.pixels([
    [(box.left + 5) * scale, (box.top + box.height / 2) * scale],
    [(box.left - 6) * scale, (box.top + box.height / 2) * scale],
  ]);
  expect(near(edge, [0, 0, 255, 255], 20)).toBe(true);
  expect(near(outside, [0, 0, 0, 255], 20)).toBe(true);
});

test("shadow color and offset reach the preview", async ({ page }) => {
  await page.getByRole("button", { name: "Shadow", exact: true }).click();
  await page.getByLabel("Shadow color").fill("#ff00ff");
  await page.getByLabel("Shadow offset").fill("40");
  await expect(page.locator("#screenshot-preview img").locator("..")).toHaveCSS(
    "box-shadow",
    /rgba\(255, 0, 255, 0\.5\d*\) 0px 40px/,
  );
});

test("uploaded image background fills the export", async ({ page }) => {
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ff00ff";
    ctx.fillRect(0, 0, 64, 64);
    return canvas.toDataURL().split(",")[1];
  });
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "image", exact: true }).click();
  await (await chooser).setFiles({ name: "bg.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByTestId("background-image")).toBeAttached();
  await page.getByLabel("Background blur").fill("10");
  const out = await exportPng(page);
  const [corner] = await out.pixels([[4, 4]]);
  expect(near(corner, [255, 0, 255, 255], 20)).toBe(true);
});

test("light browser frame shows the title bar text in preview and export", async ({ page }) => {
  await page.getByRole("button", { name: "macOS Light" }).click();
  await page.getByLabel("Frame title").fill("screentoclean.com");
  await expect(page.getByText("screentoclean.com")).toBeVisible();
  const box = await page.evaluate(() => {
    const preview = document.getElementById("screenshot-preview")!;
    const frame = preview.querySelector("img")!.parentElement!;
    const p = preview.getBoundingClientRect();
    const f = frame.getBoundingClientRect();
    return { left: f.left - p.left, top: f.top - p.top, preview: p.width };
  });
  const out = await exportPng(page);
  const scale = out.width / box.preview;
  const [bar] = await out.pixels([[(box.left + 80) * scale, (box.top + 4) * scale]]);
  expect(near(bar, [232, 232, 232, 255])).toBe(true);
});

test("current style saves as a named preset and can be deleted", async ({ page }) => {
  await solid(page, "#123456");
  await page.getByRole("button", { name: "Presets", exact: true }).click();
  await page.getByLabel("Preset name").fill("Launch style");
  await page.getByRole("button", { name: "Save style" }).click();
  await expect(page.getByRole("button", { name: "Launch style", exact: true })).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Presets", exact: true }).click();
  await expect(page.getByRole("button", { name: "Launch style", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Launch style", exact: true }).click();
  await expect(page.locator("#screenshot-preview")).toHaveCSS("background-color", "rgb(18, 52, 86)");
  await page.getByRole("button", { name: "Delete Launch style" }).click();
  await expect(page.getByRole("button", { name: "Launch style", exact: true })).toHaveCount(0);
});

async function plainCard(page: Page) {
  await solid(page, "#000000");
  await page.getByRole("button", { name: "None", exact: true }).first().click();
  await page.getByLabel("Shadow Blur in pixels").fill("0");
  return page.evaluate(() => {
    const preview = document.getElementById("screenshot-preview")!;
    const card = preview.querySelector("img")!.parentElement!;
    const p = preview.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    return { left: c.left - p.left, top: c.top - p.top, width: c.width, height: c.height, preview: p.width };
  });
}

test("position offset and scale move the screenshot in the export", async ({ page }) => {
  const box = await plainCard(page);
  const before = await exportPng(page);
  const scale = before.width / box.preview;
  const center: [number, number] = [(box.left + box.width / 2) * scale, (box.top + box.height / 2) * scale];
  const [original] = await before.pixels([center]);
  await page.getByRole("button", { name: "Position" }).click();
  await page.getByLabel("Card scale").fill("0.6");
  await page.getByLabel("Horizontal offset").fill("20");
  const shift = 0.2 * before.width;
  const moved = await page.locator("#screenshot-preview img").locator("..").evaluate((el) => el.getBoundingClientRect());
  const p = await page.locator("#screenshot-preview").evaluate((el) => el.getBoundingClientRect());
  expect(Math.abs(moved.left + moved.width / 2 - p.left - (box.left + box.width / 2) - shift / scale)).toBeLessThan(2);
  const after = await exportPng(page);
  const [shifted, oldLeft] = await after.pixels([
    [center[0] + shift, center[1]],
    [(box.left + 8) * scale, center[1]],
  ]);
  expect(near(shifted, original, 40)).toBe(true);
  expect(near(oldLeft, [0, 0, 0, 255], 10)).toBe(true);
  await page.getByRole("button", { name: "Reset position" }).click();
  await expect(page.getByLabel("Card scale")).toHaveValue("1");
});

test("rotation turns the card about its centre in the export", async ({ page }) => {
  const box = await plainCard(page);
  await page.getByRole("button", { name: "Position" }).click();
  await page.getByLabel("Rotate").fill("15");
  const out = await exportPng(page);
  const scale = out.width / box.preview;
  const { left, top, width, height } = box;
  // Turning the card about its centre uncovers its old top-left corner and keeps the centre on the screenshot.
  const [topLeft, centre] = await out.pixels([
    [(left + 4) * scale, (top + 4) * scale],
    [(left + width * 0.5) * scale, (top + height * 0.5) * scale],
  ]);
  expect(near(topLeft, [0, 0, 0, 255], 10)).toBe(true);
  expect(near(centre, [0, 0, 0, 255], 10)).toBe(false);
  const rect = await page.locator("#screenshot-preview img").locator("..").evaluate((el) => getComputedStyle(el).rotate);
  expect(rect).toBe("15deg");
});

test("screenshot colour suggestions set the exported background", async ({ page }) => {
  const row = page.getByRole("group", { name: "From your screenshot" });
  await expect(row.getByRole("button")).toHaveCount(4);
  const solidSuggestion = row.getByRole("button", { name: "Screenshot solid 3" });
  const hex = (await solidSuggestion.getAttribute("title"))!;
  await solidSuggestion.click();
  await expect(solidSuggestion).toHaveAttribute("aria-pressed", "true");
  const out = await exportPng(page);
  const [corner] = await out.pixels([[2, 2]]);
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  expect(near(corner, [...rgb, 255], 4)).toBe(true);
  const gradient = row.getByRole("button", { name: "Screenshot gradient 1" });
  const value = (await gradient.getAttribute("title"))!;
  expect(value).toMatch(/^linear-gradient\(135deg, #[0-9a-f]{6} 0%, #[0-9a-f]{6} 100%\)$/);
  await gradient.click();
  const [start] = (await (await exportPng(page)).pixels([[1, 1]]));
  const from = value.match(/#([0-9a-f]{6})/)![1];
  expect(near(start, [...[0, 2, 4].map((i) => parseInt(from.slice(i, i + 2), 16)), 255], 30)).toBe(true);
});
