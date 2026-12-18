import { test, expect } from "@playwright/test";
import axe from "axe-core";
declare global {
  interface Window {
    axe: typeof axe;
  }
}

for (const path of ["/", "/terms", "/privacy", "/editor"]) {
  test("accessible page " + path, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.addScriptTag({ content: axe.source });
    const violations = await page.evaluate(async () =>
      (await window.axe.run()).violations.map((rule) => [rule.id, rule.nodes.map((node) => node.target)]),
    );
    expect(violations).toEqual([]);
  });
}

test("accessible landing page in dark mode", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, colorScheme: "dark" });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () =>
    (await window.axe.run()).violations.map((rule) => [rule.id, rule.nodes.map((node) => node.target)]),
  );
  expect(violations).toEqual([]);
  await page.close();
});

for (const path of ["/blur-screenshot", "/code-to-image", "/changelog"]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`accessible ${path} in ${colorScheme} mode`, async ({ browser, baseURL }) => {
      const page = await browser.newPage({ baseURL, colorScheme });
      await page.goto(path, { waitUntil: "networkidle" });
      await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
      await page.addScriptTag({ content: axe.source });
      const violations = await page.evaluate(async () =>
        (await window.axe.run()).violations.map((rule) => [rule.id, rule.nodes.map((node) => node.target)]),
      );
      expect(violations).toEqual([]);
      await page.close();
    });
  }
}
