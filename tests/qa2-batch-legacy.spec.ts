import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("v1 backups from before playback speed, tilt and logo still import", async ({ page }, info) => {
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Local projects", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Local projects" });
  await dialog.getByText("Save project locally").click();
  const download = page.waitForEvent("download");
  await dialog.getByTitle("Export backup").click();
  const backup = JSON.parse(await readFile(await (await download).path(), "utf8"));

  // Match the v1 screenshot snapshot and fullClip emitted by commit 2047621.
  const style = backup.projects[0].project.style;
  delete style.logo;
  delete style.tilt;
  style.clip = { start: 0, end: null, points: [] };
  await dialog.getByLabel("Backup file").setInputFiles({
    name: "legacy.screentoclean.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)),
  });
  const imported = dialog.getByText("Imported 1 project.");
  await expect(imported.or(dialog.getByRole("alert"))).toBeVisible();
  await dialog.screenshot({ path: info.outputPath("import.png") });
  expect(await dialog.getByRole("alert").allTextContents()).toEqual([]);
  await expect(imported).toBeVisible();
  await expect(dialog.getByTitle("Export backup")).toHaveCount(2);
});
