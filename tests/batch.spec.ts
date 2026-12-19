import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { crc32 } from "node:zlib";

const sizes = [
  ["x-twitter-post", 1600, 900],
  ["x-header", 1500, 500],
  ["open-graph", 1200, 630],
  ["linkedin-post", 1200, 627],
  ["instagram-post", 1080, 1080],
  ["instagram-story", 1080, 1920],
  ["youtube-thumbnail", 1280, 720],
  ["product-hunt-gallery", 1270, 760],
  ["dribbble-shot", 1600, 1200],
] as const;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
});

/** Parses a ZIP: local headers, CRC-32 of each stored entry, central directory and end record. */
function unzip(bytes: Buffer) {
  const entries: { name: string; data: Buffer }[] = [];
  let at = 0;
  while (bytes.readUInt32LE(at) === 0x04034b50) {
    expect(bytes.readUInt16LE(at + 8)).toBe(0);
    const crc = bytes.readUInt32LE(at + 14);
    const size = bytes.readUInt32LE(at + 18);
    expect(bytes.readUInt32LE(at + 22)).toBe(size);
    const nameLength = bytes.readUInt16LE(at + 26);
    const name = bytes.toString("utf8", at + 30, at + 30 + nameLength);
    const start = at + 30 + nameLength + bytes.readUInt16LE(at + 28);
    const data = bytes.subarray(start, start + size);
    expect(crc32(data) >>> 0, name).toBe(crc);
    entries.push({ name, data });
    at = start + size;
  }
  const directory = at;
  for (const entry of entries) {
    expect(bytes.readUInt32LE(at)).toBe(0x02014b50);
    const nameLength = bytes.readUInt16LE(at + 28);
    expect(bytes.toString("utf8", at + 46, at + 46 + nameLength)).toBe(entry.name);
    at += 46 + nameLength + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
  expect(bytes.readUInt32LE(at)).toBe(0x06054b50);
  expect(bytes.readUInt16LE(at + 10)).toBe(entries.length);
  expect(bytes.readUInt32LE(at + 16)).toBe(directory);
  expect(at + 22).toBe(bytes.length);
  return entries;
}

const pngSize = (data: Buffer) => {
  expect(data.toString("ascii", 1, 4)).toBe("PNG");
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
};

/** Largest per-channel difference between two PNGs of the same size. */
function difference(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(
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
    [a.toString("base64"), b.toString("base64")],
  );
}

function pixel(page: Page, data: Buffer, x: number, y: number) {
  return page.evaluate(
    async ({ data, x, y }) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      return Array.from(ctx.getImageData(Math.round(x * image.width), Math.round(y * image.height), 1, 1).data);
    },
    { data: data.toString("base64"), x, y },
  );
}

/** Everything the user can see of the project: name, size choice, undo and redo, and the preview itself. */
async function editorState(page: Page) {
  const preview = page.locator("#screenshot-preview");
  await page.mouse.move(0, 0);
  await page.locator("body").evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(500);
  return {
    name: await page.getByLabel("Project name", { exact: true }).inputValue(),
    size: await page.getByLabel("Social size").inputValue(),
    undo: await page.getByTitle("Undo", { exact: true }).isEnabled(),
    redo: await page.getByTitle("Redo", { exact: true }).isEnabled(),
    layout: await preview.evaluate((el: HTMLElement) => [el.offsetWidth, el.offsetHeight, el.style.cssText]),
    src: await preview.locator("img").first().getAttribute("src"),
    clones: await page.locator(".stage-view > [aria-hidden=true]").count(),
    pixels: await preview.screenshot(),
  };
}

/** Opening any modal dialog can shift one channel of a composited pixel by 1, so the preview allows that. */
async function expectUnchanged(page: Page, before: Awaited<ReturnType<typeof editorState>>) {
  const { pixels, ...after } = await editorState(page);
  const { pixels: original, ...expected } = before;
  expect(after).toEqual(expected);
  expect(await difference(page, original, pixels)).toBeLessThanOrEqual(1);
}

async function prepare(page: Page) {
  await page.getByLabel("Project name", { exact: true }).fill("Batch demo");
  await page.getByText("solid", { exact: true }).click();
  await page.getByLabel("Background color").fill("#ff00ff");
  await expect(page.getByTitle("Undo", { exact: true })).toBeEnabled();
}

async function open(page: Page, entry: "Export all sizes…" | "Batch export…") {
  await page.getByRole("button", { name: "Image settings" }).click();
  await page.getByRole("button", { name: entry }).click();
  return page.getByRole("dialog");
}

test("exports every social size into one valid ZIP that matches single exports", async ({ page }) => {
  await prepare(page);
  const before = await editorState(page);
  const dialog = await open(page, "Export all sizes…");
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download ZIP" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Batch demo-sizes.zip");
  const entries = unzip(await readFile(await file.path()));
  expect(entries.map((entry) => entry.name)).toEqual(
    sizes.map(([slug, w, h]) => `Batch demo-${slug}-${w}x${h}.png`),
  );
  for (const [index, [, w, h]] of sizes.entries()) expect(pngSize(entries[index].data)).toEqual([w, h]);
  await expect(dialog.getByRole("status")).toHaveText("Downloaded 9 sizes.");
  await dialog.getByRole("button", { name: "Close batch export" }).click();
  await expectUnchanged(page, before);

  // Pick each of two sizes by hand and export: the ZIP entries must be the same pixels.
  for (const index of [2, 5]) {
    await page.getByLabel("Social size").selectOption(`custom:${sizes[index][1]}/${sizes[index][2]}`);
    await page.waitForTimeout(300);
    const single = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export", exact: true }).click();
    const bytes = await readFile(await (await single).path());
    expect(pngSize(bytes)).toEqual([sizes[index][1], sizes[index][2]]);
    expect(await difference(page, bytes, entries[index].data)).toBeLessThanOrEqual(1);
  }
});

test("applies the current style to many screenshots and keeps the project", async ({ page }) => {
  await prepare(page);
  const before = await editorState(page);
  const colors = { red: [255, 0, 0], green: [0, 255, 0], blue: [0, 0, 255] } as const;
  const images = await page.evaluate((colors) => {
    return Object.values(colors).map(([r, g, b]) => {
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 240;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, 0, 400, 240);
      return canvas.toDataURL().split(",")[1];
    });
  }, colors);
  const dialog = await open(page, "Batch export…");
  await expect(dialog).toContainText("Annotations, crop and colour adjustments from this project are not applied.");
  await dialog.getByLabel("Screenshots to batch export").setInputFiles([
    { name: "shot.png", mimeType: "image/png", buffer: Buffer.from(images[0], "base64") },
    { name: "shot.png", mimeType: "image/png", buffer: Buffer.from(images[1], "base64") },
    { name: "écran.png", mimeType: "image/png", buffer: Buffer.from(images[2], "base64") },
    { name: "broken.png", mimeType: "image/png", buffer: Buffer.from("not a png") },
  ]);
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download ZIP" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Batch demo-batch.zip");
  const entries = unzip(await readFile(await file.path()));
  expect(entries.map((entry) => entry.name)).toEqual(["shot.png", "shot-2.png", "écran.png"]);
  await expect(dialog.getByRole("list", { name: "Skipped files" })).toContainText("broken.png");
  for (const [index, color] of Object.values(colors).entries()) {
    expect(await pixel(page, entries[index].data, 0.5, 0.5)).toEqual([...color, 255]);
    expect(await pixel(page, entries[index].data, 0.005, 0.5)).toEqual([255, 0, 255, 255]);
  }
  await dialog.getByRole("button", { name: "Close batch export" }).click();
  await expectUnchanged(page, before);

  // Importing the second screenshot by hand with the same style gives the same pixels as its batch entry.
  await page.locator("#media-file").setInputFiles({
    name: "shot.png",
    mimeType: "image/png",
    buffer: Buffer.from(images[1], "base64"),
  });
  await expect(page.locator("#screenshot-preview img")).toHaveAttribute("src", /^blob:/);
  await page.waitForTimeout(500);
  const single = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const bytes = await readFile(await (await single).path());
  expect(pngSize(bytes)).toEqual(pngSize(entries[1].data));
  expect(await difference(page, bytes, entries[1].data)).toBeLessThanOrEqual(1);
});

test("cancel downloads nothing and leaves the project as it was", async ({ page }) => {
  await prepare(page);
  const before = await editorState(page);
  const downloads: string[] = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));
  const dialog = await open(page, "Export all sizes…");
  // Cancel from inside the page as soon as the button exists: a round trip per click lets a fast export finish first.
  await dialog.getByRole("button", { name: "Download ZIP" }).evaluate((start: HTMLButtonElement) => {
    start.click();
    const timer = setInterval(() => {
      const cancel = [...document.querySelectorAll<HTMLButtonElement>("dialog[open] button")].find(
        (button) => button.textContent?.trim() === "Cancel",
      );
      if (!cancel) return;
      clearInterval(timer);
      cancel.click();
    }, 0);
  });
  await expect(dialog.getByRole("status")).toHaveText("Cancelled. Nothing was downloaded.");
  await page.waitForTimeout(1500);
  expect(downloads).toEqual([]);
  await dialog.getByRole("button", { name: "Close batch export" }).click();
  await expectUnchanged(page, before);
});
