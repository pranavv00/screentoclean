import { expect, test } from "@playwright/test";

test("social sizes guide discloses the custom canvas area limit", async ({ page }, info) => {
  await page.goto("/social-media-screenshot-sizes");
  const guide = await page.locator("main").textContent();
  await page.goto("/editor#sample");
  await page.getByText("Custom canvas", { exact: true }).click();
  await page.getByLabel("Canvas width").fill("9000");
  await page.getByLabel("Canvas height").fill("9000");
  await page.getByRole("button", { name: "Apply dimensions" }).click();
  const warning = page.getByText(/Use at most 64 megapixels/);
  await expect(warning).toBeVisible();
  await warning.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("canvas-limit.png") });
  expect(guide).toMatch(/64\s*(megapixels|MP)|67,?108,?864/i);
});

test("the code guide and changelog do not promise unclipped long code lines", async ({ page }, info) => {
  await page.goto("/code-to-image");
  const guide = await page.locator("main").textContent();
  await page.goto("/changelog");
  const changes = await page.locator("main").textContent();
  await page.goto("/editor");
  await page.getByRole("button", { name: "Code or text to image", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Code or text").fill("a".repeat(200));
  await expect(dialog.getByRole("status")).toContainText("Lines longer than 160 characters are cut off");
  await dialog.screenshot({ path: info.outputPath("code-limit.png") });
  expect.soft(guide).not.toContain("Long lines are kept whole");
  expect(changes).not.toContain("Long code lines stay whole");
});
