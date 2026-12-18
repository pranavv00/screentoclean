import { test, expect, type Page } from "@playwright/test";

const RED_PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC";

async function controlled(page: Page) {
  await page.goto("/editor");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test("service worker registers, controls the page and announces offline readiness", async ({ page }) => {
  await controlled(page);
  await expect(page.getByRole("status").filter({ hasText: "Ready to work offline" })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("Ready to work offline")).toHaveCount(0);
  const header = await page.request.get("/sw.js");
  expect(header.headers()["cache-control"]).toBe("no-cache");
});

test("editor works offline after one visit", async ({ page, context }) => {
  await controlled(page);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Try a sample project" }).click();
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
});

test("online navigations come from the network, not the cache", async ({ page }) => {
  await controlled(page);
  await page.evaluate(async () => {
    for (const key of await caches.keys()) {
      const cache = await caches.open(key);
      if (await cache.match("/editor"))
        await cache.put("/editor", new Response("<h1>STALE</h1>", { headers: { "content-type": "text/html" } }));
    }
  });
  await page.reload();
  await expect(page.getByText("Drag & drop a screenshot or video")).toBeVisible();
  await expect(page.getByText("STALE")).toHaveCount(0);
});

test("manifest declares file handlers, a share target and shortcuts", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.file_handlers[0].action).toBe("/editor");
  expect(Object.keys(manifest.file_handlers[0].accept)).toEqual(
    expect.arrayContaining(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif", "image/bmp"]),
  );
  expect(manifest.share_target).toMatchObject({ method: "POST", enctype: "multipart/form-data" });
  expect(manifest.shortcuts.map((item: { url: string }) => item.url)).toEqual(["/editor", "/editor#sample"]);
});

test("a file opened from the OS lands in the editor", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "launchQueue", {
      value: {
        setConsumer(consumer: unknown) {
          Object.assign(window, { launchConsumer: consumer });
        },
      },
    });
  });
  await page.goto("/editor");
  await page.waitForFunction(() => "launchConsumer" in window);
  await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const file = new File([bytes], "opened.png", { type: "image/png" });
    const consumer = (window as unknown as { launchConsumer: (params: unknown) => void }).launchConsumer;
    consumer({ files: [{ getFile: async () => file }] });
  }, RED_PNG);
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
});

test("an image shared to the app lands in the editor and is cleared", async ({ page }) => {
  await controlled(page);
  await page.evaluate((data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], "shared.png", { type: "image/png" }));
    const form = document.createElement("form");
    form.method = "POST";
    form.action = "/share-target";
    form.enctype = "multipart/form-data";
    const input = document.createElement("input");
    input.type = "file";
    input.name = "media";
    input.files = transfer.files;
    form.append(input);
    document.body.append(form);
    form.submit();
  }, RED_PNG);
  await page.waitForURL(/\/editor/);
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
  expect(await page.evaluate(async () => !!(await caches.match("/shared-file")))).toBe(false);
});
