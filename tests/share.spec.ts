import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";

const background = "#3366cc";
const menu = (page: Page) => page.getByRole("button", { name: "More copy and share options" });
const status = (page: Page) => page.locator("#export-status");

test.beforeEach(async ({ context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
});

async function openSample(page: Page, name = "Launch notes") {
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
  await page.getByText("solid", { exact: true }).click();
  await page.getByLabel("Background color").fill(background);
  await page.getByLabel("Project name", { exact: true }).fill(name);
  await page.getByLabel("Project name", { exact: true }).press("Enter");
}

async function chooseFormat(page: Page, format: string, scale = "2") {
  await page.getByRole("button", { name: "Image settings" }).click();
  await page.getByLabel("Image format").selectOption(format);
  await page.getByLabel("Output scale").selectOption(scale);
}

async function previewSize(page: Page) {
  return page.locator("#screenshot-preview").evaluate((el: HTMLElement) => [el.offsetWidth, el.offsetHeight]);
}

/** Decodes an image in the page and returns its size, a corner pixel and a digest of every pixel. */
function decode(page: Page, src: string) {
  return page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const digest = await crypto.subtle.digest("SHA-256", data);
    return {
      width: canvas.width,
      height: canvas.height,
      corner: Array.from(ctx.getImageData(4, 4, 1, 1).data),
      digest: Array.from(new Uint8Array(digest)).join(","),
    };
  }, src);
}

function parsePdf(bytes: Buffer) {
  const text = bytes.toString("latin1");
  expect(text.startsWith("%PDF-1.4\n")).toBe(true);
  expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
  const xref = Number(/startxref\n(\d+)\n%%EOF\s*$/.exec(text)![1]);
  const table = /^xref\n0 (\d+)\n/.exec(text.slice(xref))!;
  const size = Number(table[1]);
  expect(Number(/\/Size (\d+)/.exec(text.slice(xref))![1])).toBe(size);
  expect(text.match(/^\d+ 0 obj$/gm)!.length).toBe(size - 1);
  const entries = text.slice(xref + table[0].length, xref + table[0].length + 20 * size);
  expect(entries.slice(0, 20)).toBe("0000000000 65535 f \n");
  const objects: Record<number, number> = {};
  for (let i = 1; i < size; i++) {
    const entry = entries.slice(i * 20, i * 20 + 20);
    expect(entry).toMatch(/^\d{10} 00000 n \n$/);
    const offset = Number(entry.slice(0, 10));
    expect(text.slice(offset, offset + `${i} 0 obj\n`.length)).toBe(`${i} 0 obj\n`);
    objects[i] = offset;
  }
  const mediaBox = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text)!.slice(1).map(Number);
  const image = /\/Subtype \/Image .*\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(text)!;
  const start = image.index + image[0].length;
  const jpeg = bytes.subarray(start, start + Number(image[1]));
  expect(text.slice(start + jpeg.length, start + jpeg.length + 10)).toBe("\nendstream");
  expect(text).toContain("/Title <FEFF");
  return { mediaBox, jpeg, title: text };
}

function validateWithTool(path: string, [width, height]: number[]) {
  const which = (tool: string) => {
    try {
      return execFileSync("which", [tool]).toString().trim();
    } catch {
      return "";
    }
  };
  if (which("qpdf")) execFileSync("qpdf", ["--check", path]);
  else if (which("pdfinfo")) expect(execFileSync("pdfinfo", [path]).toString()).toContain("Pages:          1");
  else if (which("mutool")) execFileSync("mutool", ["info", path]);
  else if (which("sips")) {
    // macOS CoreGraphics parses the PDF and reports its page in pixels at 72 dpi.
    const out = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", path]).toString();
    expect(out).toContain(`pixelWidth: ${width}`);
    expect(out).toContain(`pixelHeight: ${height}`);
  } else test.info().annotations.push({ type: "pdf-tool", description: "no PDF validator installed" });
}

test("PDF export downloads a valid single-page PDF named after the project", async ({ page }) => {
  await openSample(page);
  await chooseFormat(page, "pdf");
  await expect(page.getByText("PDF embeds a JPEG and fills transparent areas with white.")).toBeVisible();
  await page.keyboard.press("Escape");
  const [width, height] = (await previewSize(page)).map((n) => n * 2);

  const download = page.waitForEvent("download");
  await page.locator("#export-action").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Launch notes.pdf");
  const path = await file.path();
  const { mediaBox, jpeg, title } = parsePdf(await readFile(path));
  expect(mediaBox).toEqual([width, height]);
  const name = Buffer.from("Launch notes", "utf16le").swap16().toString("hex").toUpperCase();
  expect(title).toContain(`/Title <FEFF${name}>`);
  expect(jpeg.readUInt16BE(0)).toBe(0xffd8);
  expect(jpeg.readUInt16BE(jpeg.length - 2)).toBe(0xffd9);
  const decoded = await decode(page, "data:image/jpeg;base64," + jpeg.toString("base64"));
  expect([decoded.width, decoded.height]).toEqual([width, height]);
  const expected = [0x33, 0x66, 0xcc];
  decoded.corner.slice(0, 3).forEach((value, i) => expect(Math.abs(value - expected[i])).toBeLessThan(8));
  validateWithTool(path, [width, height]);

  await chooseFormat(page, "pdf", "1");
  await page.getByLabel("PDF page").selectOption("a4");
  await page.keyboard.press("Escape");
  const a4 = page.waitForEvent("download");
  await page.locator("#export-action").click();
  const a4Pdf = parsePdf(await readFile(await (await a4).path()));
  expect(a4Pdf.mediaBox).toEqual(width > height ? [841.89, 595.28] : [595.28, 841.89]);
});

test("copy data URI, Markdown, HTML and file name put the expected text on the clipboard", async ({ page }) => {
  await openSample(page);
  await chooseFormat(page, "png");
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await page.locator("#export-action").click();
  const png = await readFile(await (await download).path());
  const exported = await decode(page, "data:image/png;base64," + png.toString("base64"));
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());

  await menu(page).click();
  await page.getByRole("button", { name: "Copy as data URI" }).click();
  await expect(status(page)).toContainText("Data URI copied");
  const uri = await clipboard();
  expect(uri).toMatch(/^data:image\/png;base64,/);
  expect(await decode(page, uri)).toEqual(exported);

  await menu(page).click();
  await page.getByRole("button", { name: "Copy Markdown" }).click();
  await expect(status(page)).toContainText("Markdown copied");
  expect(await clipboard()).toBe(`![Launch notes](${uri})`);

  await menu(page).click();
  await page.getByRole("button", { name: "Copy HTML <img>" }).click();
  await expect(status(page)).toContainText("HTML copied");
  expect(await clipboard()).toBe(`<img src="${uri}" alt="Launch notes">`);

  await menu(page).click();
  await page.getByRole("button", { name: "Copy file name" }).click();
  await expect(status(page)).toContainText("Copied");
  expect(await clipboard()).toBe("Launch notes.png");
});

test("Share sends the PNG file when Web Share supports files and hides otherwise", async ({ page }) => {
  await page.addInitScript(() => {
    if (location.hash !== "#sample") return;
    const shared: { name: string; type: string; size: number; title?: string }[] = [];
    Object.assign(window, { shared });
    Object.defineProperty(Navigator.prototype, "canShare", {
      configurable: true,
      value: (data: ShareData) => !!data.files?.length,
    });
    Object.defineProperty(Navigator.prototype, "share", {
      configurable: true,
      value: async (data: ShareData) => {
        for (const file of data.files ?? [])
          shared.push({ name: file.name, type: file.type, size: file.size, title: data.title });
      },
    });
  });
  await openSample(page);
  await menu(page).click();
  await page.getByRole("button", { name: "Share…" }).click();
  await expect(status(page)).toHaveText("Shared.");
  const shared = await page.evaluate(() => (window as unknown as { shared: unknown[] }).shared);
  expect(shared).toEqual([
    { name: "Launch notes.png", type: "image/png", size: expect.any(Number), title: "Launch notes" },
  ]);

  const plain = await page.context().newPage();
  await plain.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "canShare", { configurable: true, value: undefined });
    Object.defineProperty(Navigator.prototype, "share", { configurable: true, value: undefined });
  });
  await plain.goto("/editor?plain#sample", { waitUntil: "networkidle" });
  await expect(plain.locator("#screenshot-preview img")).toBeVisible();
  await menu(plain).click();
  await expect(plain.getByRole("button", { name: "Copy file name" })).toBeVisible();
  await expect(plain.getByRole("button", { name: "Share…" })).toHaveCount(0);
});

test("Open in new tab shows the image and Print reports success", async ({ page, context }) => {
  await openSample(page);
  await menu(page).click();
  const tab = context.waitForEvent("page");
  await page.getByRole("button", { name: "Open in new tab" }).click();
  const opened = await tab;
  await opened.waitForLoadState();
  expect(opened.url()).toMatch(/^blob:/);
  expect(await opened.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  await page.evaluate(() => {
    const original = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "contentWindow")!;
    Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", {
      get() {
        const view = original.get!.call(this) as Window;
        view.print = () => Object.assign(window, { printed: this.contentDocument.querySelector("img").naturalWidth });
        return view;
      },
    });
  });
  await menu(page).click();
  await page.getByRole("button", { name: "Print" }).click();
  await expect(status(page)).toHaveText("Print dialog opened.");
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBeGreaterThan(0);
});

test("eyedropper appears only with the EyeDropper API and applies the picked colour", async ({ page, context }) => {
  await page.addInitScript(() => {
    Object.assign(window, {
      EyeDropper: class {
        open() {
          return Promise.resolve({ sRGBHex: "#12ab34" });
        }
      },
    });
  });
  await openSample(page);
  await page.getByRole("button", { name: "Eyedropper for background" }).click();
  await expect(page.getByLabel("Background color")).toHaveValue("#12ab34");

  const plain = await context.newPage();
  await plain.addInitScript(() => delete (window as { EyeDropper?: unknown }).EyeDropper);
  await openSample(plain);
  await expect(plain.getByLabel("Background color")).toHaveValue(background);
  await expect(plain.getByRole("button", { name: "Eyedropper for background" })).toHaveCount(0);
});

test("share menu works from the keyboard and has no axe violations while open", async ({ page }) => {
  await openSample(page);
  await menu(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#share-menu")).toBeVisible();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    if (await page.getByRole("button", { name: "Copy file name" }).evaluate((el) => el === document.activeElement))
      break;
  }
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () =>
    (await (window as unknown as { axe: typeof axe }).axe.run()).violations.map((rule) => rule.id),
  );
  expect(violations).toEqual([]);
  await page.keyboard.press("Enter");
  await expect(status(page)).toContainText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Launch notes.png");
  await menu(page).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.locator("#share-menu")).toBeHidden();
});

test("top bar does not overflow at 375px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
  const bar = page.locator("#export-action").locator("xpath=ancestor::div[contains(@class,'h-14')]");
  expect(await bar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await expect(menu(page)).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#export-action")).toBeInViewport({ ratio: 1 });
});
