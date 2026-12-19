import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import axe from "axe-core";
import { useCases } from "../src/components/landing/useCases";
import { masterPresets } from "../src/data/presets";

const preview = (page: Page) => page.locator("#screenshot-preview img");
const markup = (page: Page) => page.getByRole("dialog", { name: "Edit screenshot" });
const activeTool = (page: Page, tool: string) => markup(page).locator(`button[aria-pressed="true"][title^="${tool}"]`);

async function pngSize(page: Page) {
  const download = page.waitForEvent("download");
  await page.locator("#export-action").click();
  const bytes = await readFile(await (await download).path());
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

async function violations(page: Page) {
  await page.addScriptTag({ content: axe.source });
  return page.evaluate(async () =>
    (await (window as unknown as { axe: typeof axe }).axe.run()).violations.map((rule) => [
      rule.id,
      rule.nodes.map((node) => node.target),
    ]),
  );
}

function redPng(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 150;
    canvas.getContext("2d")!.fillRect(0, 0, 300, 150);
    return canvas.toDataURL().split(",")[1];
  });
}

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));

test("#sample&size=og exports exactly 1200×630 and clears the hash", async ({ page }) => {
  await page.goto("/editor#sample&size=og", { waitUntil: "networkidle" });
  await expect(preview(page)).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  expect(await pngSize(page)).toEqual([1200, 630]);
});

test("#sample&size=og&tool=Blur opens the markup editor on Blur", async ({ page }) => {
  await page.goto("/editor#sample&size=og&tool=Blur", { waitUntil: "networkidle" });
  await expect(activeTool(page, "Blur")).toBeVisible();
});

test("#sample:<bg>&preset=<id> applies the preset over the sample", async ({ page }) => {
  await page.goto("/editor#sample:s2&preset=dev-dark", { waitUntil: "networkidle" });
  await expect(preview(page)).toBeVisible();
  await page.getByRole("button", { name: "Presets", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Dev Mode/ })).toHaveAttribute("aria-pressed", "true");
});

for (const [open, name] of [
  ["code", "Code or text to image"],
  ["post", "Post card to image"],
  ["projects", "Local projects"],
] as const)
  test(`#open=${open} opens its dialog without an image`, async ({ page }) => {
    await page.goto("/editor#open=" + open, { waitUntil: "networkidle" });
    await expect(page.getByRole("dialog", { name })).toBeVisible();
  });

test("#sample&open=batch and #sample&open=scan open batch export and the scanner", async ({ page }) => {
  await page.goto("/editor#sample&open=batch", { waitUntil: "networkidle" });
  await expect(page.getByRole("dialog", { name: /batch/i })).toBeVisible();
  // A fresh load: on the same page the hash change would first ask before replacing the sample.
  await page.goto("about:blank");
  await page.goto("/editor#sample&open=scan", { waitUntil: "networkidle" });
  await expect(activeTool(page, "Redact")).toBeVisible();
  await expect(markup(page).getByRole("button", { name: "Scan for sensitive information" })).toBeVisible();
});

test("unknown and malformed values are ignored", async ({ page }) => {
  for (const hash of ["#size=nope&tool=Hammer&open=evil&preset=x", "#%E0%A4%A&&==&size", "#tool=", "#sample:zz&size=../og"]) {
    await page.goto("/editor" + hash, { waitUntil: "networkidle" });
    await expect(markup(page)).toHaveCount(0);
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    expect(new URL(page.url()).hash).toBe("");
  }
  // The sample still opens on a bad background id, at the editor's default ratio.
  await expect(preview(page)).toBeVisible();
});

test("a tool link without an image waits for the first image", async ({ page }) => {
  await page.goto("/editor#tool=Arrow&size=og", { waitUntil: "networkidle" });
  await expect(markup(page)).toHaveCount(0);
  await expect(page.getByText("Drag & drop a screenshot or video")).toBeVisible();
  await page
    .locator("#media-file")
    .setInputFiles({ name: "red.png", mimeType: "image/png", buffer: Buffer.from(await redPng(page), "base64") });
  await expect(activeTool(page, "Arrow")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(markup(page)).toHaveCount(0);
  expect(await pngSize(page)).toEqual([1200, 630]);
});

test("each use-case CTA opens the editor in the promised state", async ({ page }) => {
  const promised: Record<string, (page: Page) => Promise<void>> = {
    "/editor": async (page) => {
      await expect(page.getByText("Drag & drop a screenshot or video")).toBeVisible();
    },
    "/editor#sample": async (page) => {
      await expect(preview(page)).toBeVisible();
    },
    "/editor#sample&tool=Blur": async (page) => expect(activeTool(page, "Blur")).toBeVisible(),
    "/editor#sample&tool=Arrow": async (page) => expect(activeTool(page, "Arrow")).toBeVisible(),
    "/editor#open=code": async (page) =>
      expect(page.getByRole("dialog", { name: "Code or text to image" })).toBeVisible(),
    "/editor#sample&size=og": async (page) => {
      await expect(preview(page)).toBeVisible();
      expect(await pngSize(page)).toEqual([1200, 630]);
    },
    "/editor#sample&size=x": async (page) => {
      await expect(preview(page)).toBeVisible();
      expect(await pngSize(page)).toEqual([1600, 900]);
    },
  };
  for (const { slug, cta } of useCases) {
    await page.goto("/" + slug);
    const link = page.locator("main a[href^='/editor']").first();
    await expect(link).toHaveAttribute("href", cta.href);
    if (cta.href !== "/editor") await expect(page.locator("main a[href='/editor']")).toHaveText("Open the editor");
    await link.click();
    await page.waitForURL(/\/editor/);
    await page.waitForLoadState("networkidle");
    expect(promised[cta.href], slug).toBeDefined();
    await promised[cta.href](page);
  }
});

test.describe("empty state", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/editor", { waitUntil: "networkidle" });
  });

  test("paste from clipboard imports the clipboard image", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 40;
      canvas.height = 20;
      canvas.getContext("2d")!.fillRect(0, 0, 40, 20);
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/png"));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    });
    await page.getByRole("button", { name: "Paste from clipboard" }).click();
    await expect(preview(page)).toBeVisible();
  });

  test("paste with no image on the clipboard says so", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(() => navigator.clipboard.writeText("hello"));
    await page.getByRole("button", { name: "Paste from clipboard" }).click();
    await expect(page.getByRole("status").filter({ hasText: "No image on the clipboard" })).toBeVisible();
  });

  test("sample, code, post and record actions work", async ({ page }) => {
    await page.getByRole("button", { name: "Code to image" }).click();
    await expect(page.getByRole("dialog", { name: "Code or text to image" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Post card", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Post card to image" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      navigator.mediaDevices.getDisplayMedia = () => {
        document.body.dataset.asked = "screen";
        return Promise.reject(new DOMException("Denied", "NotAllowedError"));
      };
    });
    await page.getByRole("button", { name: "Record screen", exact: true }).click();
    await expect(page.locator("body")).toHaveAttribute("data-asked", "screen");
    await page.goto("/editor", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Try a sample project" }).click();
    await expect(preview(page)).toBeVisible();
  });

  test("each template thumbnail applies its preset to the sample", async ({ page }) => {
    const group = page.getByRole("group", { name: "Start from a template on the sample" });
    const names = await group.getByRole("button").allTextContents();
    expect(names).toHaveLength(6);
    for (const name of names) {
      expect(masterPresets.some((item) => item.name === name)).toBe(true);
      await page.goto("/editor", { waitUntil: "networkidle" });
      await group.getByRole("button", { name }).click();
      await expect(preview(page)).toBeVisible();
      await page.getByRole("button", { name: "Presets", exact: true }).click();
      await expect(page.getByRole("button", { name: new RegExp("^" + name) })).toHaveAttribute("aria-pressed", "true");
    }
  });

  test("no axe violations and no overflow at 375px", async ({ page }) => {
    expect(await violations(page)).toEqual([]);
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.getByText("Drag & drop a screenshot or video")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Try a sample project" })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    const clipped = await page.locator(".stage-empty").evaluate((box) => box.scrollWidth > box.clientWidth);
    expect(clipped).toBe(false);
  });
});

test.describe("first-run tips", () => {
  test("hidden for automated browsers and deep links", async ({ page }) => {
    await page.goto("/editor", { waitUntil: "networkidle" });
    await expect(page.getByRole("dialog", { name: /Style it/ })).toHaveCount(0);
    await page.goto("/editor?tips#sample", { waitUntil: "networkidle" });
    await expect(page.getByRole("dialog", { name: /Style it/ })).toHaveCount(0);
  });

  test("step through with the keyboard, then stay dismissed", async ({ page }) => {
    await page.goto("/editor?tips", { waitUntil: "networkidle" });
    const tip = page.locator(".coach");
    await expect(tip.getByRole("heading")).toHaveText("Style it");
    expect(await violations(page)).toEqual([]);
    await expect(tip.getByRole("button", { name: "Next" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(tip.getByRole("heading")).toHaveText("Mark it up");
    await page.keyboard.press("Enter");
    await expect(tip.getByRole("heading")).toHaveText("Export it");
    await expect(page.locator("#export-action")).toHaveAttribute("data-coach", "");
    await page.keyboard.press("Enter");
    await expect(tip).toHaveCount(0);
    await page.reload({ waitUntil: "networkidle" });
    await expect(tip).toHaveCount(0);
  });

  test("Escape closes, Show tips brings them back", async ({ page }) => {
    await page.goto("/editor?tips", { waitUntil: "networkidle" });
    const tip = page.locator(".coach");
    await expect(tip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tip).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("option", { name: "Show tips" }).or(page.getByRole("button", { name: "Show tips" })).click();
    await expect(tip.getByRole("heading")).toHaveText("Style it");
  });

  test("fit inside a 375px screen", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/editor?tips", { waitUntil: "networkidle" });
    const tip = page.locator(".coach");
    for (let step = 0; step < 3; step++) {
      await expect(tip).toBeInViewport({ ratio: 1 });
      await tip.getByRole("button", { name: /Next|Done/ }).click();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
});
