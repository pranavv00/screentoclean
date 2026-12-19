import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Brand kit", exact: true }).click();
});

test("saved styles restore the chosen 3D tilt and brand logo", async ({ page }, info) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const chooser = page.waitForEvent("filechooser");
  await button("Add logo").click();
  await (await chooser).setFiles({
    name: "logo.svg", mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="32" fill="red"/></svg>'),
  });
  await expect(page.getByTestId("brand-logo")).toBeVisible();
  await button("3D tilt").click();
  await button("Up").click();
  await button("Presets").click();
  await page.getByLabel("Preset name").fill("Branded");
  await button("Save style").click();
  const preview = page.locator("#screenshot-preview");
  await preview.screenshot({ path: info.outputPath("saved.png") });
  await button("Flat").click();
  await button("Remove logo").click();
  await button("Branded").click();
  await preview.screenshot({ path: info.outputPath("restored.png") });
  expect({
    tilt: await button("Up").getAttribute("aria-pressed"),
    logos: await page.getByTestId("brand-logo").count(),
  }).toEqual({ tilt: "true", logos: 1 });
});

test("custom gradient colour pickers offer the saved brand swatches", async ({ page }, info) => {
  await page.getByLabel("New brand color").fill("#12ab34");
  await page.getByRole("button", { name: "Save brand color" }).click();
  await page.getByText("solid", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Background brand color #12ab34" })).toBeVisible();
  await page.getByText("gradient", { exact: true }).click();
  await page.getByText("Custom gradient", { exact: true }).click();
  const gradient = page.locator("details").filter({ has: page.getByLabel("Gradient start color") });
  await expect(gradient.getByLabel("Gradient end color")).toBeVisible();
  await gradient.screenshot({ path: info.outputPath("gradient.png") });
  expect(await gradient.getByRole("button", { name: /#12ab34/i }).count()).toBeGreaterThan(0);
});
