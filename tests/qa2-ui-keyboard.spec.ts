import { expect, test } from "@playwright/test";

test("Tab to batch file picker gives visible keyboard focus", async ({ page }, info) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await expect(page.locator("#screenshot-preview img").first()).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByLabel("Search commands").fill("Batch export screenshots");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Batch export screenshots" });
  await expect(dialog.getByRole("button", { name: "Close batch export" })).toBeFocused();
  const picker = dialog.getByLabel("Screenshots to batch export");
  const label = dialog.locator("label").filter({ has: page.locator("input[type=file]") });
  const box = (await label.boundingBox())!;
  // Include the area outside the border where a focus outline would be drawn.
  const clip = { x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 12 };
  const before = await page.screenshot({ clip, path: info.outputPath("before.png") });
  await page.keyboard.press("Tab");
  await expect(picker).toBeFocused();
  const focused = await page.screenshot({ clip, path: info.outputPath("focused.png") });
  expect(focused.equals(before)).toBe(false);
});

test("Enter in Commands opens only the chosen dialog after dismissing Code", async ({ page }, info) => {
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  const code = page.getByRole("button", { name: "Code or text to image" });
  await code.click();
  await expect(page.getByRole("dialog").getByLabel("Code or text", { exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(code).toBeFocused();
  await page.keyboard.press("Control+k");
  await page.getByLabel("Search commands").fill("Create image from a post");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Post card to image" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("commands.png") });
  await expect(page.getByRole("dialog")).toHaveCount(1);
});
