import { expect, test } from "@playwright/test";
import axe from "axe-core";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
});

test("shortcut reference lists new annotation bindings", async ({ page }) => {
  const rows = await page.locator("dialog[open] dl > div").allTextContents();
  for (const [key, tool] of Object.entries({
    B: "Blur", X: "Pixelate", S: "Spotlight", M: "Magnifier", E: "Emoji", N: "Callout",
  })) {
    expect.soft(rows.some(row => row.trim().startsWith(key) && row.includes(tool)), key + " " + tool).toBe(true);
  }
});

test("keyboard users can focus the scrollable shortcut list", async ({ page }) => {
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () =>
    (await window.axe.run()).violations.map(rule => rule.id)
  );
  expect(violations).not.toContain("scrollable-region-focusable");
});
