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

/** A solid PNG made in the page, for upload through the real file pickers. */
async function solidPng(page: Page, color: string, width: number, height: number) {
  const base64 = await page.evaluate(
    ({ color, width, height }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, height);
      return canvas.toDataURL().split(",")[1];
    },
    { color, width, height },
  );
  return { name: "solid.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

async function exportBytes(page: Page) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  return readFile(await (await download).path());
}

const BACKGROUND = "#ff00ff";

/** Solid card on a solid background, square corners, no frame and no shadow, so the card edge is exact. */
async function tiltCard(page: Page) {
  await page.locator("#media-file").setInputFiles(await solidPng(page, "#2060c0", 800, 500));
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
  await solid(page, BACKGROUND);
  await page.getByRole("button", { name: "None", exact: true }).first().click();
  await page.getByLabel("Shadow Blur in pixels").fill("0");
  await page.getByLabel("Roundness in pixels").fill("0");
  await page.getByRole("button", { name: "Shadow", exact: true }).click();
  await page.getByLabel("Shadow offset").fill("0");
  await page.getByRole("button", { name: "3D tilt" }).click();
}

/** The card's four corners as the browser projects them, scaled to export pixels. */
async function previewCorners(page: Page, exportWidth: number) {
  return page.getByTestId("screenshot-card").evaluate((card, exportWidth) => {
    const preview = document.getElementById("screenshot-preview")!.getBoundingClientRect();
    const scale = exportWidth / preview.width;
    return [
      ["0", "0"],
      ["100%", "0"],
      ["100%", "100%"],
      ["0", "100%"],
    ].map(([left, top]) => {
      const probe = document.createElement("div");
      probe.style.cssText = `position:absolute;left:${left};top:${top};width:0;height:0`;
      card.append(probe);
      const rect = probe.getBoundingClientRect();
      probe.remove();
      return [(rect.left - preview.left) * scale, (rect.top - preview.top) * scale] as [number, number];
    });
  }, exportWidth);
}

/**
 * Finds each card corner in the PNG as the non-background pixel furthest toward that corner, and checks that
 * every sampled point inside the card is card-coloured (no mesh seams). Returns the corner errors in px.
 */
async function measureCorners(page: Page, bytes: Buffer, expected: [number, number][]) {
  return page.evaluate(
    async ({ data, expected }) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      const { data: px, width, height } = ctx.getImageData(0, 0, image.width, image.height);
      const cx = expected.reduce((sum, [x]) => sum + x, 0) / 4;
      const cy = expected.reduce((sum, [, y]) => sum + y, 0) / 4;
      const errors = expected.map(([ex, ey]) => {
        const length = Math.hypot(ex - cx, ey - cy);
        const [dx, dy] = [(ex - cx) / length, (ey - cy) / length];
        let best = -Infinity;
        let found = [0, 0];
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            // Card where the pixel is at least half way from magenta to the card blue.
            if (px[i] > 144 || px[i + 2] < 160) continue;
            const score = (x + 0.5) * dx + (y + 0.5) * dy;
            if (score > best) [best, found] = [score, [x + 0.5, y + 0.5]];
          }
        return Math.hypot(found[0] - ex, found[1] - ey);
      });
      let seams = 0;
      const [a, b, c, d] = expected;
      for (let j = 1; j < 60; j++)
        for (let k = 1; k < 60; k++) {
          const [u, v] = [0.02 + (0.96 * k) / 60, 0.02 + (0.96 * j) / 60];
          const x = (1 - u) * (1 - v) * a[0] + u * (1 - v) * b[0] + u * v * c[0] + (1 - u) * v * d[0];
          const y = (1 - u) * (1 - v) * a[1] + u * (1 - v) * b[1] + u * v * c[1] + (1 - u) * v * d[1];
          const i = (Math.round(y) * width + Math.round(x)) * 4;
          if (Math.abs(px[i] - 0x20) > 8 || Math.abs(px[i + 1] - 0x60) > 8 || Math.abs(px[i + 2] - 0xc0) > 8) seams++;
        }
      return { errors, seams };
    },
    { data: bytes.toString("base64"), expected },
  );
}

async function pngWidth(bytes: Buffer) {
  return bytes.readUInt32BE(16);
}

for (const preset of ["Right", "Isometric"]) {
  test(`${preset} tilt export matches the preview's projected corners`, async ({ page }) => {
    await tiltCard(page);
    await page.getByRole("button", { name: preset, exact: true }).click();
    const bytes = await exportBytes(page);
    const expected = await previewCorners(page, await pngWidth(bytes));
    const { errors, seams } = await measureCorners(page, bytes, expected);
    console.log(`${preset} corner error px`, errors.map((e) => e.toFixed(2)).join(" "));
    expect(Math.max(...errors)).toBeLessThan(2);
    expect(seams).toBe(0);
  });
}

test("tilt combined with rotate, scale and offset matches the preview", async ({ page }) => {
  await tiltCard(page);
  await page.getByLabel("Tilt vertical").fill("15");
  await page.getByLabel("Tilt horizontal").fill("-20");
  await page.getByLabel("Perspective").fill("900");
  await page.getByRole("button", { name: "Position" }).click();
  await page.getByLabel("Rotate").fill("8");
  await page.getByLabel("Card scale").fill("0.8");
  await page.getByLabel("Horizontal offset").fill("10");
  await page.getByLabel("Vertical offset").fill("-5");
  const bytes = await exportBytes(page);
  const expected = await previewCorners(page, await pngWidth(bytes));
  const { errors, seams } = await measureCorners(page, bytes, expected);
  console.log("combined corner error px", errors.map((e) => e.toFixed(2)).join(" "));
  expect(Math.max(...errors)).toBeLessThan(2);
  expect(seams).toBe(0);
});

test("Flat tilt exports the same bytes as no tilt", async ({ page }) => {
  await page.getByRole("button", { name: "3D tilt" }).click();
  const before = await exportBytes(page);
  await page.getByRole("button", { name: "Right", exact: true }).click();
  await expect(page.getByTestId("tilt-shadow")).toBeVisible();
  await page.getByRole("button", { name: "Flat", exact: true }).click();
  await expect(page.getByTestId("tilt-shadow")).toHaveCount(0);
  expect((await exportBytes(page)).equals(before)).toBe(true);
});

test("brand logo exports at its corner and survives save and reload", async ({ page }) => {
  await solid(page, "#000000");
  await page.getByRole("button", { name: "Brand kit" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add logo" }).click();
  await (await chooser).setFiles(await solidPng(page, "#ff0000", 100, 100));
  await page.getByLabel("Logo corner").selectOption("bl");
  await expect(page.getByTestId("brand-logo")).toBeVisible();
  const reds = async () => {
    const out = await exportPng(page);
    const scale = out.width / (await page.locator("#screenshot-preview").evaluate((el: HTMLElement) => el.offsetWidth));
    // Logo is 64 preview px, 16 px from the edges.
    const box = 40 * scale;
    const corners = [
      [26 * scale, 26 * scale],
      [out.width - 26 * scale - box, 26 * scale],
      [26 * scale, out.height - 26 * scale - box],
      [out.width - 26 * scale - box, out.height - 26 * scale - box],
    ];
    const counts = [];
    for (const [x, y] of corners)
      counts.push((await out.region(x, y, box, box)).filter(([r, g, b]) => r > 230 && g < 30 && b < 30).length);
    return counts;
  };
  const [tl, tr, bl, br] = await reds();
  expect(bl).toBeGreaterThan(0.95 * (bl + 1));
  expect([tl, tr, br]).toEqual([0, 0, 0]);
  const library = page.getByRole("button", { name: "Local projects", exact: true });
  const dialog = page.getByRole("dialog", { name: "Local projects" });
  await library.click();
  await dialog.getByText("Save project locally").click();
  await expect(dialog.getByTitle("Export backup").first()).toBeEnabled();
  await page.reload({ waitUntil: "networkidle" });
  await library.click();
  await dialog.getByText("Untitled project").first().click();
  await expect(page.getByTestId("brand-logo")).toBeVisible();
  const after = await reds();
  expect(after[2]).toBeGreaterThan(0);
  expect([after[0], after[1], after[3]]).toEqual([0, 0, 0]);
});

test("saved brand colours are offered as swatches for the background", async ({ page }) => {
  await solid(page, "#000000");
  await page.getByRole("button", { name: "Brand kit" }).click();
  await page.getByLabel("New brand color").fill("#12ab34");
  await page.getByRole("button", { name: "Save brand color" }).click();
  await page.getByRole("button", { name: "Background brand color #12ab34" }).click();
  await expect(page.locator("#screenshot-preview")).toHaveCSS("background-color", "rgb(18, 171, 52)");
});

/** Rows of a PNG that hold at least `min` pixels within 60 of `color`, grouped into runs: the ink bands. */
function inkBands(page: Page, png: Buffer, color: [number, number, number], min = 3) {
  return page.evaluate(
    async ({ data, color, min }) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
      const bands: [number, number][] = [];
      for (let y = 0; y < image.height; y++) {
        let count = 0;
        for (let x = 0; x < image.width; x++) {
          const i = (y * image.width + x) * 4;
          if (color.every((value, c) => Math.abs(pixels[i + c] - value) < 60)) count++;
        }
        if (count < min) continue;
        const last = bands.at(-1);
        if (last && last[1] >= y - 1) last[1] = y;
        else bands.push([y, y]);
      }
      return { bands, height: image.height };
    },
    { data: png.toString("base64"), color, min },
  );
}

const GREEN: [number, number, number] = [0, 255, 0];

async function headline(page: Page, title: string, position: "top" | "bottom") {
  await page.getByRole("button", { name: "Headline" }).click();
  await page.getByLabel("Headline title").fill(title);
  await page.getByLabel("Headline position").selectOption(position);
  await page.getByLabel("Headline color").fill("#00ff00");
  await page.getByLabel("Headline size").fill("40");
  await expect(page.getByTestId("headline")).toBeVisible();
}

/** The card's box in the preview as fractions of the canvas, so they apply to any export scale. */
const cardBox = (page: Page) =>
  page.evaluate(() => {
    const preview = document.getElementById("screenshot-preview")!.getBoundingClientRect();
    const card = document.querySelector("#screenshot-preview img")!.parentElement!.getBoundingClientRect();
    return { top: (card.top - preview.top) / preview.height, bottom: (card.bottom - preview.top) / preview.height };
  });

for (const position of ["top", "bottom"] as const) {
  test(`headline ${position} is drawn in its band and the card stays clear of it`, async ({ page }) => {
    await solid(page, "#000000");
    // Top runs on a fixed store size, bottom on the auto ratio with the default browser frame.
    if (position === "top") await page.getByLabel("Social size").selectOption("custom:1290/2796");
    await headline(page, "HELLO", position);
    const card = await cardBox(page);
    const bytes = await exportBytes(page);
    const { bands, height } = await inkBands(page, bytes, GREEN);
    expect(bands.length).toBeGreaterThan(0);
    for (const [from, to] of bands) {
      if (position === "top") expect(to).toBeLessThan(card.top * height);
      else expect(from).toBeGreaterThan(card.bottom * height);
    }
  });
}

test("a long headline wraps to the same lines in preview and export", async ({ page }) => {
  await solid(page, "#000000");
  await page.getByLabel("Social size").selectOption("custom:1080/1920");
  await headline(page, "WRAP THIS VERY LONG HEADLINE ONTO SEVERAL LINES OF TEXT NOW", "top");
  const lines = await page.getByTestId("headline").locator("div").count();
  expect(lines).toBeGreaterThan(1);
  const card = await cardBox(page);
  const preview = await inkBands(page, await page.locator("#screenshot-preview").screenshot(), GREEN);
  const exported = await inkBands(page, await exportBytes(page), GREEN);
  const above = (result: typeof preview) => result.bands.filter(([, to]) => to < card.top * result.height);
  expect(above(preview).length).toBe(lines);
  expect(above(exported).length).toBe(lines);
  // Each line sits at the same height, as a fraction of the canvas.
  for (const [index, [from]] of above(exported).entries())
    expect(Math.abs(from / exported.height - above(preview)[index][0] / preview.height)).toBeLessThan(0.01);
});

const LIGHT_BODY = [0xd9, 0xda, 0xdf];
const LIGHT_BASE = [0xc4, 0xc6, 0xcc];
/** Points on each device's bezel and stand with their light colours, and the screen centre, in device widths. */
const deviceProbes = {
  Android: { bezel: [[0.015, 1.05, LIGHT_BODY]], screen: [0.5, 1.05] },
  Laptop: { bezel: [[0.5, 0.006, LIGHT_BODY], [0.2, 0.58, LIGHT_BASE]], screen: [0.5, 0.28] },
  Monitor: { bezel: [[0.2, 0.58, LIGHT_BODY], [0.5, 0.73, LIGHT_BASE]], screen: [0.5, 0.28] },
} as const;

for (const [name, probe] of Object.entries(deviceProbes)) {
  test(`${name} device draws its light bezel and the screenshot inside its screen`, async ({ page }) => {
    await solid(page, "#ff00ff");
    await page.getByLabel("Shadow Blur in pixels").fill("0");
    await page.getByRole("group", { name: "Device mockup" }).getByRole("button", { name, exact: true }).click();
    await page.getByRole("button", { name: "Light bezel" }).click();
    const box = await page.getByTestId("device-mockup").evaluate((el) => {
      const preview = document.getElementById("screenshot-preview")!;
      const p = preview.getBoundingClientRect();
      const d = el.getBoundingClientRect();
      return { x: d.left - p.left, y: d.top - p.top, width: d.width, preview: p.width };
    });
    const out = await exportPng(page);
    const k = out.width / box.preview;
    const at = ([x, y]: readonly [number, number, ...unknown[]]) =>
      [(box.x + x * box.width) * k, (box.y + y * box.width) * k] as [number, number];
    const found = await out.pixels([...probe.bezel.map(at), at(probe.screen)]);
    const screen = found.pop()!;
    for (const [index, pixel] of found.entries())
      expect(near(pixel, [...probe.bezel[index][2]], 12), `${name} probe ${index}: ${pixel}`).toBe(true);
    expect(near(screen, [255, 0, 255], 40)).toBe(false);
    expect(near(screen, [0xd9, 0xda, 0xdf], 8)).toBe(false);
  });
}

test("store and web sizes export at their exact dimensions", async ({ page }) => {
  test.setTimeout(120_000);
  const sizes = [
    [1290, 2796], [1242, 2688], [2064, 2752], [2880, 1800], [1080, 1920],
    [1024, 500], [1280, 800], [1280, 640], [1584, 396], [2560, 1440],
  ];
  for (const [width, height] of sizes) {
    await page.getByLabel("Social size").selectOption(`custom:${width}/${height}`);
    const out = await exportPng(page);
    expect([out.width, out.height]).toEqual([width, height]);
  }
});

/** The stored entries of a ZIP, by local header. */
function zipEntries(bytes: Buffer) {
  const entries: { name: string; data: Buffer }[] = [];
  for (let at = 0; bytes.readUInt32LE(at) === 0x04034b50; ) {
    const size = bytes.readUInt32LE(at + 18);
    const nameLength = bytes.readUInt16LE(at + 26);
    const start = at + 30 + nameLength + bytes.readUInt16LE(at + 28);
    entries.push({ name: bytes.toString("utf8", at + 30, at + 30 + nameLength), data: bytes.subarray(start, start + size) });
    at = start + size;
  }
  return entries;
}

test("batch store sizes with a headline and device equal single exports", async ({ page }) => {
  test.setTimeout(120_000);
  await solid(page, "#000000");
  await page.getByRole("group", { name: "Device mockup" }).getByRole("button", { name: "Android", exact: true }).click();
  await headline(page, "A HEADLINE LONG ENOUGH TO WRAP ON A PHONE", "top");
  await page.getByRole("button", { name: "Image settings" }).click();
  await page.getByRole("button", { name: "Export all sizes…" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Select all Social").click();
  await dialog.getByLabel("Select all Google Play").click();
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download ZIP" }).click();
  const entries = zipEntries(await readFile(await (await download).path()));
  expect(entries.map((entry) => entry.name.replace(/^.*-(\d+x\d+)\.png$/, "$1"))).toEqual(["1080x1920", "1024x500"]);
  await dialog.getByRole("button", { name: "Close batch export" }).click();
  for (const [index, ratio] of ["custom:1080/1920", "custom:1024/500"].entries()) {
    await page.getByLabel("Social size").selectOption(ratio);
    await page.waitForTimeout(300);
    const single = await exportBytes(page);
    const diff = await page.evaluate(
      async (sources) => {
        const read = async (data: string) => {
          const image = new Image();
          image.src = "data:image/png;base64," + data;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(image, 0, 0);
          return ctx.getImageData(0, 0, image.width, image.height).data;
        };
        const [x, y] = await Promise.all(sources.map(read));
        if (x.length !== y.length) return 255;
        let max = 0;
        for (let i = 0; i < x.length; i++) max = Math.max(max, Math.abs(x[i] - y[i]));
        return max;
      },
      [single.toString("base64"), entries[index].data.toString("base64")],
    );
    expect(diff, ratio).toBeLessThanOrEqual(1);
  }
});
