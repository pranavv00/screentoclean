import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { tokenize } from "../src/lib/codeImage";

test("tokenizer covers comments, strings, numbers, keywords, functions and punctuation", () => {
  const types = (code: string, language: Parameters<typeof tokenize>[1]) =>
    Object.fromEntries(tokenize(code, language).map((token) => [token.text.trim(), token.type]));
  const js = types('const n = 42; // hi\nlog("x");', "javascript");
  expect(js).toMatchObject({ const: "keyword", "42": "number", "// hi": "comment", log: "function", '"x"': "string", "=": "punctuation" });
  expect(types("def f():\n  # c\n  return 'a'", "python")).toMatchObject({ def: "keyword", f: "function", "# c": "comment", "'a'": "string" });
  expect(types('{"a": 1, "b": true}', "json")).toMatchObject({ '"a"': "property", "1": "number", true: "keyword" });
  expect(types("fn main() { println!(\"x\"); }", "rust")).toMatchObject({ fn: "keyword", main: "function", println: "function" });
  expect(types("func main() {}", "go")).toMatchObject({ func: "keyword", main: "function" });
  expect(types('<a href="x">', "html")).toMatchObject({ "<a": "tag", href: "property", '"x"': "string" });
  expect(types("echo $HOME # c", "bash")).toMatchObject({ echo: "keyword", $HOME: "property", "# c": "comment" });
  const source = "/* a */ .x { color: #fff; }\n`t ${1}`";
  expect(tokenize(source, "css").map((token) => token.text).join("")).toBe(source);
  expect(tokenize(source, "javascript").map((token) => token.text).join("")).toBe(source);
});

test("toolbar opens the dialog, Escape closes it and focus returns", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const trigger = page.getByRole("button", { name: "Code or text to image" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Code or text to image" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("img", { name: "Preview of the code image" })).toBeVisible();
  const area = dialog.getByLabel("Code or text");
  await area.fill("a");
  await area.press("End");
  await area.press("Tab");
  await expect(area).toHaveValue("a  ");
  await expect(area).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await dialog.getByLabel("Code or text").fill(Array.from({ length: 400 }, (_, i) => "x".repeat(i % 7 ? 10 : 300)).join("\n"));
  await expect(dialog.getByRole("status")).toContainText("Showing the first");
  await expect(dialog.getByRole("status")).toContainText("cut off");
  await dialog.getByRole("button", { name: "Close code to image" }).click();
  await expect(dialog).toBeHidden();
});

test("command palette creates a code image that exports with theme pixels", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Commands (⌘/Ctrl K)" }).click();
  await page.getByLabel("Search commands").fill("code or text");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Code or text to image" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Code or text")).toBeFocused();
  await dialog.getByLabel("Code or text").fill('function greet(name) {\n  return "Hello, " + name;\n}');
  await dialog.getByLabel("Theme").selectOption("monokai");
  await dialog.getByLabel("Window title").fill("greet.js");
  await expect(dialog.getByRole("status")).toContainText("×");
  await dialog.getByRole("button", { name: "Use in editor" }).click();
  await expect(dialog).toBeHidden();

  const media = page.locator("#screenshot-preview img").first();
  await expect(media).toBeVisible();
  const [width, height] = await media.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  expect(width).toBeGreaterThanOrEqual(840);
  expect(width).toBeLessThanOrEqual(3600);
  expect(height).toBeGreaterThan(200);
  expect(height).toBeLessThan(width);
  await expect(page.getByLabel("Project name", { exact: true })).toHaveValue("greet.js");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const bytes = await readFile(await (await download).path());
  expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
  const counts = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const near = (i: number, [r, g, b]: number[], tolerance: number) =>
      Math.abs(pixels[i] - r) + Math.abs(pixels[i + 1] - g) + Math.abs(pixels[i + 2] - b) <= tolerance;
    let background = 0;
    let keyword = 0;
    let text = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (near(i, [0x27, 0x28, 0x22], 6)) background++;
      else if (near(i, [0xf9, 0x26, 0x72], 60)) keyword++;
      else if (near(i, [0xf8, 0xf8, 0xf2], 30)) text++;
    }
    return { background, keyword, text };
  }, bytes.toString("base64"));
  expect(counts.background).toBeGreaterThan(10000);
  expect(counts.keyword).toBeGreaterThan(50);
  expect(counts.text).toBeGreaterThan(50);
});

test("replacing existing work asks first", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const trigger = page.getByRole("button", { name: "Code or text to image" });
  const dialog = page.getByRole("dialog", { name: "Code or text to image" });
  const use = dialog.getByRole("button", { name: "Use in editor" });
  await trigger.click();
  await use.click();
  const first = await page.locator("#screenshot-preview img").first().getAttribute("src");
  await trigger.click();
  await dialog.getByLabel("Code or text").fill("Second");
  await dialog.getByLabel("Language").selectOption("text");
  page.once("dialog", (prompt) => prompt.dismiss());
  await use.click();
  await expect(dialog).toBeVisible();
  expect(await page.locator("#screenshot-preview img").first().getAttribute("src")).toBe(first);
  page.once("dialog", (prompt) => prompt.accept());
  await use.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("#screenshot-preview img").first()).not.toHaveAttribute("src", first!);
  await expect(page.getByLabel("Project name", { exact: true })).toHaveValue("debounce.ts");
});
