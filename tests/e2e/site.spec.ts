import { expect, test } from "@playwright/test";
import { trackConsoleErrors } from "./helpers";

/** Public site in both languages: pages open, texts are translated, the console is clean. */
const PAGES = [
  { path: "/ru", heading: "Продажи без таблиц и потерянных заявок" },
  { path: "/en", heading: "Sales without spreadsheets or lost leads" },
  { path: "/ru/pricing", heading: "Простые цены за пространство, а не за каждого человека" },
  { path: "/en/pricing", heading: "Simple pricing per workspace, not per person" },
  { path: "/ru/terms", heading: "Условия использования" },
  { path: "/en/privacy", heading: "Privacy policy" },
];

for (const { path, heading } of PAGES) {
  test(`site page ${path}`, async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole("link", { name: path.startsWith("/ru") ? "Начать бесплатно" : "Start for free" }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("pricing switches between monthly and yearly", async ({ page }) => {
  await page.goto("/en/pricing");
  await expect(page.getByText("$29", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: /Yearly/ }).click();
  await expect(page.getByText("$290", { exact: true })).toBeVisible();
});

test("phone width has no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const path of ["/ru", "/ru/pricing"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("sitemap and robots", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/en/pricing");
  expect(sitemap).toContain("/ru/privacy");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /*/app");
});
