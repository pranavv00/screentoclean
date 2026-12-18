import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const W = 600,
  H = 400;
type Rect = [x: number, y: number, w: number, h: number];
type Stats = {
  mean: number;
  variance: number;
  r: number;
  g: number;
  b: number;
};

/** Pastes a 600×400 screenshot: 2px black/white stripes ("stripes") or red left / blue right ("split"). */
async function open(page: Page, pattern: "stripes" | "split") {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.evaluate(
    async ({ pattern, W, H }) => {
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d")!;
      if (pattern === "stripes") {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#000";
        for (let x = 0; x < W; x += 4) ctx.fillRect(x, 0, 2, H);
      } else {
        ctx.fillStyle = "#ff0000";
        ctx.fillRect(0, 0, W / 2, H);
        ctx.fillStyle = "#0000ff";
        ctx.fillRect(W / 2, 0, W / 2, H);
      }
      const blob = await new Promise<Blob>((resolve) =>
        canvas.toBlob((b) => resolve(b!)),
      );
      const data = new DataTransfer();
      data.items.add(new File([blob], "shot.png", { type: "image/png" }));
      window.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data }),
      );
    },
    { pattern, W, H },
  );
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  const dialog = page.getByRole("dialog");
  const canvas = dialog.locator("canvas");
  await expect(canvas).toBeVisible();
  async function at(x: number, y: number) {
    const r = (await canvas.boundingBox())!;
    return { x: r.x + (x * r.width) / W, y: r.y + (y * r.height) / H };
  }
  return {
    dialog,
    async draw(x: number, y: number, w: number, h: number) {
      const a = await at(x, y),
        b = await at(x + w, y + h);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2);
      await page.mouse.move(b.x, b.y);
      await page.mouse.up();
    },
    async click(x: number, y: number) {
      const a = await at(x, y);
      await page.mouse.click(a.x, a.y);
    },
  };
}

/** Closes the editor, exports the PNG and measures luma mean/variance and mean RGB of each rect. */
async function exported(page: Page, rects: Rect[]) {
  await page.getByRole("dialog").getByText("Done", { exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const bytes = await readFile(await (await download).path());
  return page.evaluate(
    async ({ data, rects, W, H }) => {
      // The export renders the whole preview frame; crop back to where the screenshot sits in it.
      const frame = document.getElementById("screenshot-preview")!;
      const shot = frame.querySelector<HTMLImageElement>(
        "img[alt='Uploaded screenshot']",
      )!;
      const outer = frame.getBoundingClientRect(),
        inner = shot.getBoundingClientRect();
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const k = img.width / outer.width;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        img,
        (inner.left - outer.left) * k,
        (inner.top - outer.top) * k,
        inner.width * k,
        inner.height * k,
        0,
        0,
        W,
        H,
      );
      return rects.map(([x, y, w, h]) => {
        const px = ctx.getImageData(x, y, w, h).data;
        let r = 0,
          g = 0,
          b = 0,
          sum = 0,
          sq = 0;
        const n = px.length / 4;
        for (let i = 0; i < px.length; i += 4) {
          const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          r += px[i];
          g += px[i + 1];
          b += px[i + 2];
          sum += l;
          sq += l * l;
        }
        return {
          mean: sum / n,
          variance: sq / n - (sum / n) ** 2,
          r: r / n,
          g: g / n,
          b: b / n,
        };
      });
    },
    { data: bytes.toString("base64"), rects, W, H },
  ) as Promise<Stats[]>;
}

test("pixelate and blur flatten striped text-like detail into the export", async ({
  page,
}) => {
  const { dialog, draw } = await open(page, "stripes");
  await page.keyboard.press("x");
  await expect(
    dialog.getByRole("button", { name: "Pixelate", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await draw(40, 40, 200, 140);
  await dialog.getByRole("button", { name: "Blur", exact: true }).click();
  await draw(340, 40, 200, 140);
  await expect(dialog.getByText("Layers · 2")).toBeVisible();
  await dialog.getByTitle("Duplicate layer").click();
  await expect(dialog.getByText("Layers · 3")).toBeVisible();
  await dialog.getByText("Undo", { exact: true }).click();
  await expect(dialog.getByText("Layers · 2")).toBeVisible();
  const [pixelated, blurred, untouched] = await exported(page, [
    [60, 60, 160, 100],
    [360, 60, 160, 100],
    [60, 260, 160, 100],
  ]);
  expect(untouched.variance).toBeGreaterThan(10000);
  expect(pixelated.variance).toBeLessThan(200);
  expect(blurred.variance).toBeLessThan(200);
  expect(pixelated.mean).toBeGreaterThan(90);
  expect(pixelated.mean).toBeLessThan(170);
});

test("spotlights dim everything outside their union", async ({ page }) => {
  const { dialog, draw } = await open(page, "split");
  await page.keyboard.press("s");
  await draw(40, 40, 120, 120);
  await draw(400, 200, 120, 120);
  await expect(dialog.getByText("Layers · 2")).toBeVisible();
  const [lit, other, outsideRed, outsideBlue] = await exported(page, [
    [60, 60, 80, 80],
    [420, 220, 80, 80],
    [40, 300, 80, 60],
    [400, 40, 80, 60],
  ]);
  expect(lit.r).toBeGreaterThan(250);
  expect(other.b).toBeGreaterThan(250);
  expect(outsideRed.r).toBeGreaterThan(100);
  expect(outsideRed.r).toBeLessThan(130);
  expect(outsideBlue.b).toBeLessThan(130);
});

test("magnifier shows source pixels at 2x inside a ring", async ({ page }) => {
  const { dialog, draw } = await open(page, "split");
  await page.keyboard.press("m");
  await dialog.getByRole("button", { name: "Color #111111" }).click();
  await draw(270, 140, 120, 120);
  await expect(dialog.getByText("Layers · 1")).toBeVisible();
  const [shifted, outside, ring] = await exported(page, [
    [285, 195, 10, 10],
    [200, 195, 10, 10],
    [269, 199, 2, 2],
  ]);
  // Unmagnified x=290 is red; at 2x around x=330 it samples x=310, which is blue.
  expect(shifted.b).toBeGreaterThan(240);
  expect(shifted.r).toBeLessThan(15);
  expect(outside.r).toBeGreaterThan(250);
  expect(ring.mean).toBeLessThan(40);
});

test("emoji stamps and callouts render onto the export", async ({ page }) => {
  const { dialog, click } = await open(page, "split");
  await page.keyboard.press("e");
  await dialog.getByRole("button", { name: "🔥" }).click();
  await click(150, 100);
  await expect(dialog.getByText("Emoji 1")).toBeVisible();
  await page.keyboard.press("n");
  await dialog.getByLabel("New text").fill("Note");
  await dialog.getByRole("button", { name: "Color #111111" }).click();
  await click(350, 250);
  await expect(dialog.getByText("Layers · 2")).toBeVisible();
  const [stamp, fill, label, background] = await exported(page, [
    [130, 80, 40, 40],
    [352, 285, 10, 4],
    [362, 262, 50, 26],
    [20, 300, 40, 40],
  ]);
  expect(background.variance).toBeLessThan(1);
  expect(stamp.variance).toBeGreaterThan(100);
  expect(fill.mean).toBeLessThan(30);
  expect(label.mean).toBeGreaterThan(40);
});
