import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function codeImage(page: Page) {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Code or text to image" }).click();
  const dialog = page.getByRole("dialog", { name: "Code or text to image" });
  await expect(dialog.getByRole("img")).toBeVisible();
  return dialog;
}

test("a long code window title cannot make Export all unrestorable", async ({ page }) => {
  const dialog = await codeImage(page);
  await dialog.getByLabel("Window title").fill("x".repeat(201));
  await dialog.getByRole("button", { name: "Use in editor" }).click();
  await expect(page.locator("#screenshot-preview img").first()).toBeVisible();
  await page.getByRole("button", { name: "Local projects", exact: true }).click();
  const library = page.getByRole("dialog", { name: "Local projects" });
  await library.getByText("Save project locally").click();
  await expect(library.getByTitle("Export backup")).toBeEnabled();
  const [download] = await Promise.all([page.waitForEvent("download"), library.getByText("Export all").click()]);
  const buffer = await readFile(await download.path());
  await library.getByLabel("Backup file").setInputFiles({
    name: "all.screentoclean.json", mimeType: "application/json", buffer,
  });
  const success = library.getByText("Imported 1 project.");
  await expect(success.or(library.getByRole("alert"))).toBeVisible();
  await library.screenshot({ path: test.info().outputPath("import.png") });
  expect(await library.getByRole("alert").allTextContents()).toEqual([]);
});

test("code after column 160 is clipped even when a new token starts there", async ({ page }) => {
  const dialog = await codeImage(page);
  const code = dialog.getByLabel("Code or text");
  const prefix = "a".repeat(160);
  const preview = dialog.getByRole("img");
  const initial = await preview.getAttribute("src");
  await code.fill(prefix);
  await expect(preview).not.toHaveAttribute("src", initial!);
  const width = Number(await preview.getAttribute("width"));
  await code.fill(prefix + "//" + "additional comment ".repeat(8));
  await expect(dialog.getByRole("status")).toContainText("longer than 160 characters are cut off");
  await dialog.screenshot({ path: test.info().outputPath("clipping.png") });
  // Allow space for an ellipsis, but the remaining comment should have been discarded.
  expect(Number(await preview.getAttribute("width"))).toBeLessThanOrEqual(width + 24);
});
