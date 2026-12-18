import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import axe from "axe-core";

declare global {
  interface Window {
    axe: typeof axe;
  }
}

const media = (page: Page) => page.locator("#screenshot-preview img").first();
const natural = (page: Page) =>
  media(page).evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  });

/** A solid magenta PNG, made in the page so the test needs no fixture file. */
async function magentaPng(page: Page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ff00ff";
    context.fillRect(0, 0, 96, 96);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  return Buffer.from(data, "base64");
}

test("palette creates a post card with theme, hashtag accent and avatar pixels in the export", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Commands (⌘/Ctrl K)" }).click();
  await page.getByLabel("Search commands").fill("post card");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Post card to image" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Post text")).toBeFocused();

  await dialog.getByLabel("Name", { exact: true }).fill("Sam Rivera");
  await dialog.getByLabel("Handle").fill("@sam");
  await dialog.getByLabel("Post text").fill("Big day 🎉\n\nWe launched #ScreenToCleanLaunchDay with @friends https://example.com");
  await dialog.getByLabel("Theme").selectOption("dim");
  await dialog.getByLabel("Avatar image").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: await magentaPng(page) });
  await expect(dialog.getByRole("button", { name: "Remove avatar" })).toBeVisible();
  await expect(dialog.getByRole("status")).toContainText("×");
  await dialog.getByRole("button", { name: "Use in editor" }).click();
  await expect(dialog).toBeHidden();

  await expect(media(page)).toBeVisible();
  const [width, height] = await natural(page);
  expect(width).toBe(1080);
  expect(height).toBeGreaterThan(300);
  expect(height).toBeLessThan(width * 2);
  await expect(page.getByLabel("Project name", { exact: true })).toHaveValue("Post by Sam Rivera");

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
    const near = (i: number, [r, g, b]: number[], tolerance: number) =>
      Math.abs(pixels[i] - r) + Math.abs(pixels[i + 1] - g) + Math.abs(pixels[i + 2] - b) <= tolerance;
    let background = 0;
    let accent = 0;
    let avatar = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (near(i, [0x1c, 0x24, 0x33], 6)) background++;
      else if (near(i, [0x6c, 0xb2, 0xff], 50)) accent++;
      else if (near(i, [0xff, 0x00, 0xff], 12)) avatar++;
    }
    return { background, accent, avatar };
  }, bytes.toString("base64"));
  expect(counts.background).toBeGreaterThan(10000);
  expect(counts.accent).toBeGreaterThan(100);
  expect(counts.avatar).toBeGreaterThan(2000);
});

test("toolbar opens the dialog, Escape returns focus, and Use in editor applies text typed just before", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const trigger = page.getByRole("button", { name: "Post card to image" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Post card to image" });
  await expect(dialog.getByRole("img", { name: "Preview of the post card" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await dialog.getByLabel("Show counts").uncheck();
  await dialog.getByLabel("Date").fill("");
  await dialog.getByLabel("Post text").fill("short");
  await expect(dialog.getByRole("img", { name: "Preview of the post card" })).toHaveAttribute("height", /^\d+$/);
  await expect.poll(async () => Number(await dialog.getByRole("img", { name: "Preview of the post card" }).getAttribute("height"))).toBeLessThan(160);
  // No wait between typing and clicking: the debounced preview still shows "short".
  await dialog.getByLabel("Post text").fill(Array.from({ length: 12 }, (_, i) => "line " + i).join("\n"));
  await dialog.getByRole("button", { name: "Use in editor" }).click();
  await expect(dialog).toBeHidden();
  const [, height] = await natural(page);
  expect(height).toBeGreaterThan(2 * (28 + 52 + 18 + 12 * 28));

  await trigger.click();
  await dialog.getByLabel("Post text").fill("x".repeat(1200));
  await expect(dialog.getByRole("status")).toContainText("capped at 1000 characters");
  await dialog.getByRole("button", { name: "Close post card" }).click();
  await expect(dialog).toBeHidden();
});

test("375px layout has no overlapping controls and no axe violations with the dialog open", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Post card to image" }).click();
  const dialog = page.getByRole("dialog", { name: "Post card to image" });
  await expect(dialog.getByRole("img", { name: "Preview of the post card" })).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));

  const boxes = await dialog.locator("input, select, textarea, button").evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { name: element.getAttribute("aria-label") || element.closest("label")?.textContent || element.textContent, x: rect.x, y: rect.y, w: rect.width, h: rect.height };
    }),
  );
  expect(boxes.length).toBeGreaterThan(10);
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
