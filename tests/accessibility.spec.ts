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
