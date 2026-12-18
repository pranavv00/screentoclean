import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";

const library = (page: Page) => page.getByRole("dialog", { name: "Local projects" });

async function save(page: Page) {
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
  await page.getByRole("button", { name: "Local projects", exact: true }).click();
  await library(page).getByText("Save project locally").click();
  await expect(library(page).getByTitle("Export backup").first()).toBeEnabled();
}

async function downloadFile(page: Page, button: Locator) {
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
  return readFile(await download.path());
}

async function importFile(page: Page, buffer: Buffer) {
  const dialog = library(page);
  await dialog.getByLabel("Backup file").setInputFiles({
    name: "qa.screentoclean.json", mimeType: "application/json", buffer,
  });
  await expect(dialog.getByText(/Imported \d+ project/).or(dialog.getByRole("alert"))).toBeVisible();
}

test("Export all remains restorable after saving a supported BMP screenshot", async ({ page }) => {
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await save(page);
  await library(page).getByTitle("Close projects").click();
  await page.reload({ waitUntil: "networkidle" });
  // 32x32, 24-bit BMP with a BITMAPINFOHEADER and uncompressed pixels.
  const bmp = Buffer.alloc(54 + 32 * 32 * 3);
  bmp.write("BM");
  bmp.writeUInt32LE(bmp.length, 2);
  bmp.writeUInt32LE(54, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeUInt32LE(32, 18);
  bmp.writeUInt32LE(32, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  await page.locator("#media-file").setInputFiles({
    name: "test.bmp", mimeType: "image/bmp", buffer: bmp,
  });
  await save(page);
  const all = await downloadFile(page, library(page).getByText("Export all"));
  expect(JSON.parse(all.toString()).projects).toHaveLength(2);
  await importFile(page, all);
  expect(await library(page).getByRole("alert").allTextContents()).toEqual([]);
  await expect(library(page).getByTitle("Export backup")).toHaveCount(4);
});

test("renaming a project cannot produce a backup the app rejects", async ({ page }) => {
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await save(page);
  const dialog = library(page);
  await dialog.getByTitle("Rename project").click();
  const rename = dialog.getByLabel("Rename project");
  await rename.fill("x".repeat(201));
  await rename.press("Enter");
  await expect(dialog.getByText(/^x+/)).toBeVisible();
  const backup = await downloadFile(page, dialog.getByTitle("Export backup"));
  await importFile(page, backup);
  expect(await dialog.getByRole("alert").allTextContents()).toEqual([]);
  await expect(dialog.getByTitle("Export backup")).toHaveCount(2);
});

for (const corrupted of ["border", "image"]) {
  test("import rejects a corrupted " + corrupted + " before writing to the library", async ({ page }) => {
    await page.goto("/editor#sample", { waitUntil: "networkidle" });
    await save(page);
    const dialog = library(page);
    const backup = JSON.parse((await downloadFile(page, dialog.getByTitle("Export backup"))).toString());
    const entry = backup.projects[0];
    entry.project.name = "Corrupted";
    if (corrupted === "border") entry.project.style.border = null;
    else entry.source.base64 = entry.source.base64.slice(0, 16);
    await importFile(page, Buffer.from(JSON.stringify(backup)));
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(dialog.getByTitle("Export backup")).toHaveCount(1);
  });
}

test("a failed import replaces the previous import success message", async ({ page }) => {
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await save(page);
  const dialog = library(page);
  const backup = await downloadFile(page, dialog.getByTitle("Export backup"));
  await importFile(page, backup);
  await expect(dialog.getByText("Imported 1 project.")).toBeVisible();
  await dialog.getByLabel("Backup file").setInputFiles({
    name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{"),
  });
  await expect(dialog.getByRole("alert")).toContainText("not valid JSON");
  await expect(dialog.getByText("Imported 1 project.")).toBeHidden();
});
