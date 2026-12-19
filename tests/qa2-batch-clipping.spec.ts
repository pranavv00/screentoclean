import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("Isometric keeps the browser frame inside an X header at default padding", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await page.getByLabel("Social size").selectOption("custom:1500/500");
  await page.getByText("transparent", { exact: true }).click();
  await page.getByRole("button", { name: "3D tilt", exact: true }).click();
  await page.getByRole("button", { name: "Isometric", exact: true }).click();
  const preview = page.locator("#screenshot-preview");
  await preview.screenshot({ path: info.outputPath("preview.png"), animations: "disabled" });
  const overflow = await page.getByTestId("screenshot-card").evaluate((card) =>
    document.getElementById("screenshot-preview")!.getBoundingClientRect().top - card.getBoundingClientRect().top,
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const file = await download;
  await file.saveAs(info.outputPath("header.png"));
  const opaqueTopPixels = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const row = ctx.getImageData(0, 0, img.width, 1).data;
    // Shadow is translucent. Opaque pixels here belong to the clipped card itself.
    return row.filter((alpha, i) => i % 4 === 3 && alpha >= 250).length;
  }, (await readFile(await file.path())).toString("base64"));
  expect(opaqueTopPixels, JSON.stringify({ overflow, opaqueTopPixels })).toBe(0);
});
