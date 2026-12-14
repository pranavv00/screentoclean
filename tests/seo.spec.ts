import { test, expect } from "@playwright/test";

const origin = "https://screentoclean.vercel.app";
const paths = ["/", "/editor", "/privacy", "/terms"];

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
