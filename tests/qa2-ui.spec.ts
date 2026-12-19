import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function annotate(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  const dialog = page.getByRole("dialog", { name: "Edit screenshot" });
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  const canvas = dialog.locator("canvas");
  await expect(canvas).toBeVisible();
  const move = async (x: number, y: number) => {
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + x * box.width, box.y + y * box.height);
  };
  async function draw(x: number, y: number, endX = x, endY = y, shiftDuringDrag = false) {
    await move(x, y);
    await page.mouse.down();
    if (shiftDuringDrag) await page.keyboard.down("Shift");
    await move(endX, endY);
    await page.mouse.up();
    if (shiftDuringDrag) await page.keyboard.up("Shift");
  }
  return { dialog, button, draw };
}

test("deleted text stays out of unrelated shapes in exported backups", async ({ page }) => {
  const { dialog, button, draw } = await annotate(page);
  await button("Text").click();
  const draft = "Private draft";
  await dialog.getByLabel("New text").fill(draft);
  await draw(0.3, 0.4);
  await dialog.getByTitle("Delete layer").click();
  await expect(dialog.getByText("Layers · 0")).toBeVisible();
  await button("Arrow").click();
  await draw(0.1, 0.2, 0.7, 0.25);
  await button("Done").click();
  await page.getByRole("button", { name: "Local projects", exact: true }).click();
  const library = page.getByRole("dialog", { name: "Local projects" });
  await library.getByText("Save project locally").click();
  const [download] = await Promise.all([page.waitForEvent("download"), library.getByTitle("Export backup").click()]);
  await download.saveAs(test.info().outputPath("backup.json"));
  const backup = JSON.parse(await readFile(await download.path(), "utf8"));
  const layers = backup.projects[0].project.style.markup.layers;
  expect(layers).toMatchObject([{ kind: "Arrow" }]);
  expect(JSON.stringify(layers)).not.toContain(draft);
});

test("holding Shift before dragging Measure creates a width × height measurement", async ({ page }) => {
  const { dialog, button, draw } = await annotate(page);
  await button("Measure").click();
  await page.keyboard.down("Shift");
  await draw(0.15, 0.15, 0.85, 0.85);
  await page.keyboard.up("Shift");
  await dialog.screenshot({ path: test.info().outputPath("shift-drag.png") });
  await expect(dialog.getByLabel("Measurement")).toHaveText(/\d+ × \d+/);
});

test("clicking the painted top edge of an area measurement selects it", async ({ page }) => {
  const { dialog, button, draw } = await annotate(page);
  await button("Measure").click();
  await draw(0.15, 0.15, 0.85, 0.85, true);
  await expect(dialog.getByLabel("Measurement")).toHaveText(/\d+ × \d+/);
  await button("Select").click();
  await draw(0.5, 0.15);
  await dialog.screenshot({ path: test.info().outputPath("measure-edge.png") });
  await expect(button("Measure 1")).toHaveAttribute("aria-pressed", "true");
});

test("keyboard undo restores multiple layers immediately after clicking Delete", async ({ page }) => {
  const { dialog, button, draw } = await annotate(page);
  await button("Arrow").click();
  await draw(0.1, 0.2, 0.7, 0.25);
  await draw(0.1, 0.5, 0.7, 0.65);
  await button("Arrow 1").click({ modifiers: ["Shift"] });
  await button("Delete").click();
  await expect(dialog.getByText("Layers · 0")).toBeVisible();
  await expect(button("Undo")).toBeEnabled();
  await page.keyboard.press("Control+z");
  await dialog.screenshot({ path: test.info().outputPath("undo.png") });
  await expect(dialog.getByText("Layers · 2")).toBeVisible();
});

test("arrow keys on the text alignment picker do not move the layer", async ({ page }) => {
  const { dialog, button, draw } = await annotate(page);
  await button("Text").click();
  await dialog.getByLabel("New text").fill("First line\nSecond");
  await draw(0.3, 0.4);
  const y = dialog.getByLabel("Y", { exact: true });
  const initial = await y.inputValue();
  await dialog.getByRole("combobox", { name: /Align/ }).press("ArrowDown");
  await dialog.screenshot({ path: test.info().outputPath("alignment.png") });
  await expect(y).toHaveValue(initial);
});
