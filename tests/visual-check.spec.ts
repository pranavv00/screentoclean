import { test, expect } from "@playwright/test";
test("check responsive previews", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [name, path] of [
      ["landing", "/"],
      ["editor", "/editor"],
      ["sample", "/editor#sample"],
    ]) {
      await page.goto(path, { waitUntil: "networkidle" });
      if (name === "sample") await page.reload({ waitUntil: "networkidle" });
      await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`) });
      expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
  expect(errors).toEqual([]);
});
