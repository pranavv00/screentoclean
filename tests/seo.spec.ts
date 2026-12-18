import { test, expect } from "@playwright/test";
import { PUBLIC_PATHS, SITE_URL } from "../src/app/site";
import { useCases } from "../src/components/landing/useCases";

// The build and the test must agree on NEXT_PUBLIC_SITE_URL (both fall back to localhost).
const origin = SITE_URL;
const paths: string[] = [...PUBLIC_PATHS];

test("public routes have unique server-rendered metadata", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of paths) {
    expect((await page.goto(path))?.status()).toBe(200);
    const title = await page.title();
    const description = await page.locator("meta[name=description]").getAttribute("content");
    expect(title.trim()).toBeTruthy();
    expect(description?.trim()).toBeTruthy();
    titles.add(title);
    descriptions.add(description!);
    expect
      .soft(await page.locator("link[rel=canonical]").evaluate((link: HTMLLinkElement) => link.href))
      .toBe(origin + path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(/\S/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(await page.locator("meta[name=viewport]").count()).toBe(1);
    for (const link of await page
      .locator("a[href]")
      .evaluateAll((links) => links.map((el) => el.getAttribute("href")))) {
      if (link?.startsWith("/")) expect(paths).toContain(link.split("#")[0]);
    }
    expect(await page.locator('meta[name=robots][content*="noindex"]').count()).toBe(0);
  }
  expect(titles.size).toBe(paths.length);
  expect(descriptions.size).toBe(paths.length);
  await page.close();
});

test("robots advertises a sitemap covering all public pages", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const rules = await robots.text();
  expect(rules).toContain("Sitemap: " + origin + "/sitemap.xml");
  expect(rules).toMatch(/^Allow: \/$/m);
  expect(rules).not.toMatch(/^Disallow: \/$/im);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const urls = Array.from((await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g), (m) => m[1]);
  expect(urls.sort()).toEqual(paths.map((path) => origin + path).sort());
});

test("landing page is readable before JavaScript runs", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto("/");
  await expect(page.locator("h1")).toHaveCSS("opacity", "1");
  await expect(page.getByText("Get started").locator("..")).toHaveCSS("opacity", "1");
  await page.close();
});

test("landing page has share metadata, structured data and a visible FAQ", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto("/");
  await expect(page.locator("h1")).toHaveCount(1);
  for (const property of ["og:title", "og:description", "og:image", "og:image:width"]) {
    expect(await page.locator(`meta[property="${property}"]`).getAttribute("content")).toBeTruthy();
  }
  expect(await page.locator('meta[name="twitter:card"]').getAttribute("content")).toBe("summary_large_image");
  expect(await page.locator('link[rel="manifest"]').count()).toBe(1);
  expect(await page.locator('link[rel="icon"]').count()).toBeGreaterThan(0);

  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const graph = blocks.flatMap((text) => JSON.parse(text)) as Array<{ "@type": string; offers?: { price: string }; mainEntity?: { name: string }[] }>;
  const app = graph.find((node) => node["@type"] === "SoftwareApplication");
  expect(app?.offers?.price).toBe("0");
  const faqPage = graph.find((node) => node["@type"] === "FAQPage");
  const questions: string[] = faqPage?.mainEntity?.map((q) => q.name) ?? [];
  expect(questions.length).toBeGreaterThanOrEqual(6);

  const faq = page.locator("#faq details summary > span:first-child");
  await expect(faq).toHaveCount(questions.length);
  expect((await faq.allTextContents()).map((text) => text.trim())).toEqual(questions);
  await page.close();
});

test("open graph image is a 1200x630 PNG", async ({ request, page }) => {
  await page.goto("/");
  const src = await page.locator('meta[property="og:image"]').getAttribute("content");
  const response = await request.get(new URL(src!).pathname + new URL(src!).search);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  const png = await response.body();
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(630);
});

test("web app manifest is installable JSON with icons that load", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.status()).toBe(200);
  const manifest = JSON.parse(await response.text());
  expect(manifest).toMatchObject({ name: expect.any(String), short_name: "ScreenToClean", start_url: "/editor", display: "standalone" });
  const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
  expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  for (const icon of manifest.icons) {
    const image = await request.get(icon.src);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");
  }
});

test("unknown routes show a helpful 404", async ({ page }) => {
  const response = await page.goto("/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('main a[href="/"]')).toBeVisible();
  await expect(page.locator('main a[href="/editor"]')).toBeVisible();
});

test.describe("use-case pages", () => {
  const slugs = useCases.map(({ slug }) => "/" + slug);

  test("each page has unique metadata, parseable JSON-LD, a loaded image and a working CTA", async ({ browser, baseURL, request }) => {
    const page = await browser.newPage({ baseURL });
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    const sitemap = await (await request.get("/sitemap.xml")).text();
    for (const path of slugs) {
      expect((await page.goto(path))?.status(), path).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      titles.add(await page.title());
      descriptions.add((await page.locator("meta[name=description]").getAttribute("content"))!);
      expect(await page.locator("link[rel=canonical]").evaluate((link: HTMLLinkElement) => link.href)).toBe(origin + path);
      expect(await page.locator('meta[property="og:image"]').getAttribute("content")).toBeTruthy();
      const types = (await page.locator('script[type="application/ld+json"]').allTextContents())
        .flatMap((text) => JSON.parse(text))
        .map((node: { "@type": string }) => node["@type"]);
      expect(types).toEqual(expect.arrayContaining(["HowTo", "FAQPage", "BreadcrumbList"]));
      const image = page.locator("main figure img");
      await expect(image).toHaveAttribute("width", /^\d+$/);
      await expect(image).toHaveAttribute("height", /^\d+$/);
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
      const cta = page.locator('main a[href^="/editor"]').first();
      const href = (await cta.getAttribute("href"))!;
      expect((await request.get(href.split("#")[0])).status()).toBe(200);
      expect(sitemap).toContain("<loc>" + origin + path + "</loc>");
    }
    expect(titles.size).toBe(slugs.length);
    expect(descriptions.size).toBe(slugs.length);
    await page.close();
  });

  test("an unknown use case returns 404", async ({ request }) => {
    expect((await request.get("/not-a-real-use-case")).status()).toBe(404);
  });
});
