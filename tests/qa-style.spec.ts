import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor#sample", { waitUntil: "networkidle" });
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function capture(page: Page, name: string) {
  const preview = await page.locator("#screenshot-preview").screenshot({
    animations: "disabled", path: test.info().outputPath(name + "-preview.png"),
  });
  const download = page.waitForEvent("download");
  await button(page, "Export").click();
  const file = await download;
  await file.saveAs(test.info().outputPath(name + "-export.png"));
  const png = await readFile(await file.path());
  return { preview, png };
}

async function pixel(page: Page, image: Buffer, x: number, y: number) {
  return page.evaluate(async ({ data, x, y }) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(img, Math.floor(img.width * x), Math.floor(img.height * y), 1, 1, 0, 0, 1, 1);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data);
  }, { data: image.toString("base64"), x, y });
}

async function white(page: Page) {
  await page.getByText("solid", { exact: true }).click();
  await page.getByLabel("Background color").fill("#ffffff");
}

test("iPad on Instagram story keeps the same crop in the PNG", async ({ page }) => {
  await white(page);
  await page.getByLabel("Social size").selectOption("custom:1080/1920");
  await button(page, "iPad").click();
  const { preview, png } = await capture(page, "portrait");
  // This point falls inside the preview screen but outside the exported tablet.
  const expected = await pixel(page, preview, 0.5, 0.16);
  const actual = await pixel(page, png, 0.5, 0.16);
  expect(Math.abs(expected[0] - actual[0]), JSON.stringify({ expected, actual })).toBeLessThan(30);
});

test("a frame title suffix hidden by the preview ellipsis stays hidden on export", async ({ page }) => {
  await page.getByLabel("Social size").selectOption("custom:1080/1920");
  await button(page, "macOS Light").click();
  const prefix = "https://example.com/public/report?ref=";
  await page.getByLabel("Frame title").fill(prefix + "AAAA");
  const firstTitle = await page.getByText(prefix + "AAAA", { exact: true }).screenshot();
  const first = await capture(page, "first");
  await page.getByLabel("Frame title").fill(prefix + "BBBB");
  const secondTitle = await page.getByText(prefix + "BBBB", { exact: true }).screenshot();
  const second = await capture(page, "second");
  expect(firstTitle.equals(secondTitle)).toBe(true);
  expect(first.png.equals(second.png)).toBe(true);
});

test("reapplying a saved browser style clears the active device mockup", async ({ page }) => {
  await button(page, "Windows Light").click();
  await page.getByLabel("Frame title").fill("My desktop");
  await button(page, "Presets").click();
  await page.getByLabel("Preset name").fill("Desktop style");
  await button(page, "Save style").click();
  await button(page, "iPhone").click();
  await button(page, "Desktop style").click();
  await expect(button(page, "Windows Light")).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: test.info().outputPath("restored.png") });
  expect(await button(page, "iPhone").getAttribute("aria-pressed")).toBe("false");
  await expect(page.locator("#screenshot-preview")).toContainText("My desktop");
});

test("editing the angle after visiting Presets preserves custom gradient colors", async ({ page }) => {
  await page.getByText("Custom gradient").click();
  await page.getByLabel("Gradient start color").fill("#ff0000");
  await page.getByLabel("Gradient end color").fill("#0000ff");
  await button(page, "Presets").click();
  await button(page, "Backgrounds").click();
  await page.getByText("Custom gradient").click();
  await page.getByLabel("Gradient angle").fill("45");
  expect(await page.locator("#screenshot-preview").evaluate(el => getComputedStyle(el).backgroundImage))
    .toMatch(/45deg, rgb\(255, 0, 0\).*rgb\(0, 0, 255\)/);
});

test("a zero-blur offset shadow matches the preview", async ({ page }) => {
  await white(page);
  await page.getByLabel("Shadow Blur in pixels").fill("0");
  await button(page, "Shadow").click();
  await page.getByLabel("Shadow color").fill("#ff00ff");
  await page.getByLabel("Shadow offset").fill("40");
  const { preview, png } = await capture(page, "sharp-shadow");
  const expected = await pixel(page, preview, 0.5, 0.92);
  const actual = await pixel(page, png, 0.5, 0.92);
  expect(Math.abs(expected[1] - actual[1]), JSON.stringify({ expected, actual })).toBeLessThan(20);
});

test("the iPhone mockup responds to shadow color and offset controls", async ({ page }) => {
  await white(page);
  await button(page, "iPhone").click();
  await button(page, "Shadow").click();
  const before = await capture(page, "default");
  await page.getByLabel("Shadow color").fill("#ff00ff");
  await page.getByLabel("Shadow offset").fill("-40");
  const after = await capture(page, "modified");
  expect.soft(before.preview.equals(after.preview)).toBe(false);
  expect(before.png.equals(after.png)).toBe(false);
});

test("X header exports at default padding on a 375px phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await button(page, "Adjust").click();
  await page.getByLabel("Social size").selectOption("custom:1500/500");
  await button(page, "Adjust").click();
  const result = Promise.race([
    page.waitForEvent("download").then(() => "download"),
    page.getByText(/Reduce padding or enlarge the canvas/).waitFor().then(() => "padding error"),
  ]);
  await button(page, "Export").click();
  const outcome = await result;
  await page.screenshot({ path: test.info().outputPath("phone.png") });
  expect(outcome).toBe("download");
});

test("transparent areas in image backgrounds show transparency or export the preview's black fill", async ({ page }) => {
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 400;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ff00ff";
    ctx.fillRect(0, 0, 400, 400);
    return canvas.toDataURL().split(",")[1];
  });
  const chooser = page.waitForEvent("filechooser");
  await button(page, "image").click();
  await (await chooser).setFiles({ name: "half.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") });
  await expect(page.getByTestId("background-image")).toBeAttached();
  const { preview, png } = await capture(page, "transparent-image");
  const displayed = await pixel(page, preview, 0.98, 0.03);
  const actual = await pixel(page, png, 0.98, 0.03);
  // The transparent background option uses a light checkerboard, not solid black.
  expect(displayed[0] > 200 || actual[3] === 255, JSON.stringify({ displayed, actual })).toBe(true);
});
