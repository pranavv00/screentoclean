import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("image downloads use the project name, selected codec and canvas scale", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.getContext("2d")!.fillRect(0, 0, 300, 150);
    return canvas.toDataURL().split(",")[1];
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "input.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
  await page.getByLabel("Project name", { exact: true }).fill("Project notes");
  for (const [index, format] of ["jpeg", "webp", "png"].entries()) {
    const scale = index + 1;
    await page.getByRole("button", { name: "Image settings" }).click();
    if (
      format === "webp" &&
      !(await page.evaluate(() =>
        document.createElement("canvas").toDataURL("image/webp").startsWith("data:image/webp"),
      ))
    ) {
      await expect(page.locator("option[value=webp]")).toBeDisabled();
      await page.keyboard.press("Escape");
      continue;
    }
    await page.getByLabel("Image format").selectOption(format);
    await page.getByLabel("Output scale").selectOption(String(scale));
    await page.keyboard.press("Escape");
    const size = await page
      .locator("#screenshot-preview")
      .evaluate((el: HTMLElement) => [el.offsetWidth, el.offsetHeight]);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export", exact: true }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(`Project notes.${format}`);
    const bytes = await readFile(await file.path());
    if (format === "jpeg") expect(bytes.readUInt16BE(0)).toBe(0xffd8);
    if (format === "webp") expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
    if (format === "png") expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
    const dimensions = await page.evaluate(
      async (data) => {
        const image = new Image();
        image.src = "data:image/" + data.format + ";base64," + data.bytes;
        await image.decode();
        return [image.width, image.height];
      },
      { format, bytes: bytes.toString("base64") },
    );
    expect(dimensions).toEqual(size.map((n) => n * scale));
  }
});
