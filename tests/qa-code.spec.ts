import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.locator("#code-image").click();
  await expect(page.getByRole("dialog").getByRole("img")).toBeVisible();
});

test("Use in editor applies the last edit even before the preview refreshes", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  const oldHeight = await dialog.getByRole("img").evaluate((img: HTMLImageElement) => img.naturalHeight);
  // Replace the whole sample and apply it during the 120ms preview debounce.
  await dialog.getByLabel("Code or text").fill("x");
  await dialog.getByRole("button", { name: "Use in editor" }).click();
  const applied = page.locator("#screenshot-preview img");
  await expect(applied).toBeVisible();
  expect(await applied.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBeLessThan(oldHeight);
});

test("a 120-character line at 28px retains its final characters or warns of clipping", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  const img = dialog.getByRole("img");
  const initial = await img.getAttribute("src");
  await dialog.getByLabel("Font size").selectOption("28");
  await expect(img).not.toHaveAttribute("src", initial!);
  const render = async (suffix: string) => {
    const before = await img.getAttribute("src");
    await dialog.getByLabel("Code or text").fill("x".repeat(115) + suffix);
    await expect(img).not.toHaveAttribute("src", before!);
    return img.evaluate(async (el: HTMLImageElement) => {
      const bytes = await (await fetch(el.src)).arrayBuffer();
      return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).join(".");
    });
  };
  const first = await render("aaaaa");
  const second = await render("zzzzz");
  if (first === second) await expect(dialog.getByRole("status")).toContainText(/cut off|truncat|clipp/i, { timeout: 500 });
});

test("Language and Theme controls do not overlap at 375px", async ({ page }) => {
  const width = 375;
  await page.setViewportSize({ width, height: 812 });
  const dialog = page.getByRole("dialog");
  const language = (await dialog.getByLabel("Language").boundingBox())!;
  const theme = (await dialog.getByLabel("Theme").boundingBox())!;
  expect(language.x + language.width).toBeLessThanOrEqual(theme.x);
});

test("wrapped text keeps the main thread responsive for a long unbroken line", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Language").selectOption("text");
  await dialog.getByLabel("Code or text").fill("short");
  await expect(dialog.getByRole("status")).toHaveText(/× 2\d\d px/);
  const img = dialog.getByRole("img");
  const previous = await img.getAttribute("src");
  test.skip(!await page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes("longtask")), "Long Tasks API unavailable");
  await page.evaluate(() => { performance.mark("wrap-start"); });
  await dialog.getByLabel("Code or text").fill("a".repeat(10000));
  await expect(img).not.toHaveAttribute("src", previous!, { timeout: 20000 });
  const longest = await page.evaluate(() => new Promise<number>((resolve) => {
    const start = performance.getEntriesByName("wrap-start")[0].startTime;
    const observer = new PerformanceObserver((list) => {
      observer.disconnect();
      resolve(Math.max(0, ...list.getEntries().filter(e => e.startTime >= start).map(e => e.duration)));
    });
    observer.observe({ type: "longtask", buffered: true });
    setTimeout(() => { observer.disconnect(); resolve(0); }, 300);
  }));
  // Even a full second without responding to input is noticeable.
  expect(longest).toBeLessThan(1000);
});
