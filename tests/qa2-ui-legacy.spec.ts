import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("legacy straight arrows export the same pixels as before curved arrows", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor", { waitUntil: "networkidle" });
  const layer = {
    kind: "Arrow", name: "Arrow 1", color: "#ff405c", text: "Label", stroke: 6,
    x: 100, y: 260, w: 242, h: 83, hidden: false, locked: false,
  };
  const { white, reference } = await page.evaluate(({ x, y, w, h, stroke, color }) => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 400;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const white = canvas.toDataURL().split(",")[1];
    // The straight Arrow renderer from cb4babc used one stroke for the body and both wings.
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = stroke;
    ctx.translate(x + w, y + h);
    ctx.rotate(Math.atan2(h, w));
    const size = Math.min(stroke * 4, Math.hypot(w, h) / 2);
    ctx.moveTo(-Math.hypot(w, h), 0);
    ctx.lineTo(0, 0);
    ctx.lineTo(-size, -size * 0.6);
    ctx.moveTo(0, 0);
    ctx.lineTo(-size, size * 0.6);
    ctx.stroke();
    return { white, reference: canvas.toDataURL().split(",")[1] };
  }, layer);
  const entry = (name: string, base64: string, layers: (typeof layer)[]) => ({
    source: { type: "image/png", base64 },
    project: {
      name, version: 1, modified: 1,
      style: { browserFrame: "none", markup: { crop: null, layers } },
    },
  });
  const projects = [entry("Reference", reference, []), entry("Editable", white, [layer])];
  const library = page.getByRole("dialog", { name: "Local projects" });
  const open = page.getByRole("button", { name: "Local projects", exact: true });
  await open.click();
  await library.getByLabel("Backup file").setInputFiles({
    name: "arrows.screentoclean.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ format: "screentoclean-backup", version: 1, projects })),
  });
  await expect(library.getByText("Imported 2 projects.")).toBeVisible();
  page.on("dialog", (message) => message.accept());
  const images: string[] = [];
  for (const { project } of projects) {
    if (images.length) await open.click();
    await library.getByRole("button", { name: new RegExp("^" + project.name) }).click();
    await expect(library).toBeHidden();
    await expect(page.locator("#screenshot-preview img").first()).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export", exact: true }).click(),
    ]);
    await download.saveAs(info.outputPath(project.name + ".png"));
    images.push((await readFile(await download.path())).toString("base64"));
  }
  const diff = await page.evaluate(async (images) => {
    const [a, b] = await Promise.all(images.map(async (data) => {
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, img.width, img.height).data;
    }));
    let changed = 0, max = 0;
    for (let i = 0; i < a.length; i += 4) {
      const delta = Math.abs(a[i + 1] - b[i + 1]);
      if (delta > 1) changed++;
      max = Math.max(max, delta);
    }
    return { changed, max };
  }, images);
  expect(diff.changed, JSON.stringify(diff)).toBe(0);
});
