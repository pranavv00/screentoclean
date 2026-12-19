import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function backPhonePixel(page: Page, bytes: Buffer) {
  return page.evaluate(async (data) => {
    const preview = document.getElementById("screenshot-preview")!.getBoundingClientRect();
    const phone = document.querySelector('img[alt="Back iPhone screen"]')!.getBoundingClientRect();
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const x = Math.floor(((phone.left + phone.width / 2 - preview.left) / preview.width) * image.width);
    const y = Math.floor(((phone.top + phone.height / 2 - preview.top) / preview.height) * image.height);
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(image, x, y, 1, 1, 0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data[0];
  }, bytes.toString("base64"));
}

test("2 iPhones composites the back phone at preview opacity in a PNG", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 600;
    canvas.getContext("2d")!.fillRect(0, 0, 400, 600);
    return canvas.toDataURL().split(",")[1];
  });
  await page.locator("#media-file").setInputFiles({
    name: "black.png", mimeType: "image/png", buffer: Buffer.from(data, "base64"),
  });
  await page.getByText("solid", { exact: true }).click();
  await page.getByLabel("Background color").fill("#ffffff");
  await page.getByLabel("Shadow Blur in pixels").fill("0");
  await page.getByRole("button", { name: "Shadow", exact: true }).click();
  await page.getByLabel("Shadow offset").fill("0");
  await page.getByRole("button", { name: "2 iPhones", exact: true }).click();
  const preview = await page.locator("#screenshot-preview").screenshot({
    path: info.outputPath("preview.png"), animations: "disabled",
  });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const file = await download;
  await file.saveAs(info.outputPath("export.png"));
  const expected = await backPhonePixel(page, preview);
  const actual = await backPhonePixel(page, await readFile(await file.path()));
  expect(expected).toBeCloseTo(51, 0); // Black at 80% over white.
  expect(Math.abs(actual - expected), JSON.stringify({ expected, actual })).toBeLessThanOrEqual(1);
});
