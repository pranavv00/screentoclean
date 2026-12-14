import { test, expect } from "@playwright/test";

test("inspect and edit a sample without changing the export boundary", async ({ page }) => {
  await page.goto("/editor#sample:s2");
  const preview = page.locator("#screenshot-preview");
  await expect(preview.locator("img")).toBeVisible();
  const width = await preview.evaluate((node: HTMLElement) => node.offsetWidth);
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect.poll(async () => (await preview.boundingBox())?.width).toBeGreaterThan(width);
  await page.getByRole("button", { name: "Fit canvas" }).click();
  await expect.poll(async () => Math.round((await preview.boundingBox())!.width)).toBe(width);
  const initial = await preview.evaluate((node) => node.style.background);
  await page.getByText("solid", { exact: true }).click();
  await page.keyboard.press("Control+z");
  await expect.poll(() => preview.evaluate((node) => node.style.background)).toBe(initial);
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("searchbox").fill("dark theme");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.locator(".studio")).toHaveCSS("color-scheme", "dark");
  await page.reload();
  await expect(page.locator(".studio")).toHaveCSS("color-scheme", "dark");
});
