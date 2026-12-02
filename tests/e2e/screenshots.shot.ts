import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { cleanupAccount, markWorkspacePro, newAccount, signUp } from "./helpers";

/**
 * `npm run screenshots`: real screenshots of the app with sample data for the public site
 * (SPEC §9), RU and EN, at 2x density, saved to `public/screenshots/`:
 * `{locale}-{name}.png` — the whole window; `{locale}-{name}-content.png` — the page without the
 * sidebar, cut just below its content (for large, readable crops).
 */
const OUT_DIR = path.resolve("public/screenshots");
/** Pixel sizes of the screenshots, read by the site's `<Screenshot>` (crops have varying heights). */
const MANIFEST = path.resolve("src/lib/screenshots.json");

function writeManifest() {
  const sizes: Record<string, { width: number; height: number }> = {};
  for (const file of readdirSync(OUT_DIR).filter((name) => name.endsWith(".png")).sort()) {
    const png = readFileSync(path.join(OUT_DIR, file));
    // PNG header: width and height are big-endian at bytes 16 and 20.
    sizes[file.replace(/\.png$/, "")] = { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
  }
  writeFileSync(MANIFEST, `${JSON.stringify(sizes, null, 2)}
`);
}

const LOCALES = {
  ru: {
    owner: "Ольга Ветрова",
    // Shown in the profile menu; `.example` is reserved, and the app only captures mail here.
    email: "olga.vetrova@sever-studio.example",
    workspace: "Студия Север",
    workspaceLabel: "Название",
    create: "Создать пространство",
    skip: "Пропустить",
    deal: "Годовой договор на логистику",
  },
  en: {
    owner: "Emma Collins",
    email: "emma.collins@northpeak.example",
    workspace: "Northpeak Studio",
    workspaceLabel: "Name",
    create: "Create workspace",
    skip: "Skip",
    deal: "Annual logistics contract",
  },
} as const;

type Locale = keyof typeof LOCALES;
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

for (const locale of Object.keys(LOCALES) as Locale[]) {
  const texts = LOCALES[locale];
  const account = { ...newAccount(`shots-${locale}`, texts.owner), email: texts.email };

  test.describe(`screenshots ${locale}`, () => {
    test.afterAll(async () => {
      await cleanupAccount(account.email);
    });

    test(`app screenshots (${locale})`, async ({ page }) => {
      test.setTimeout(420_000);
      // A fixed address: remove what an interrupted earlier run may have left.
      await cleanupAccount(account.email);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await signUp(page, account, locale);
      await page.waitForURL(new RegExp(`/${locale}/onboarding`));
      await page.getByLabel(texts.workspaceLabel, { exact: true }).fill(texts.workspace);
      await page.getByRole("button", { name: texts.create }).click();
      await page.getByRole("button", { name: texts.skip }).click();
      await page.waitForURL(/\/app\/[^/]+\/dashboard/);
      const slug = page.url().split("/app/")[1].split("/")[0];
      // Pro shows every dashboard report; an active subscription has no trial banner.
      await markWorkspacePro(slug);

      const base = `/${locale}/app/${slug}`;
      await page.goto(`${base}/deals?view=list`);
      const dealHref = await page.getByRole("link", { name: texts.deal }).first().getAttribute("href");
      expect(dealHref).toBeTruthy();

      // `full`: the whole window (the hero); `content`: the page without the sidebar (the chapters).
      const shots: Array<{ name: string; url: string; full?: boolean; content?: boolean; prepare?: (page: Page) => Promise<void> }> = [
        { name: "deals", url: `${base}/deals`, full: true },
        { name: "deal", url: dealHref as string, content: true },
        { name: "contacts", url: `${base}/contacts`, content: true },
        { name: "tasks", url: `${base}/tasks`, content: true },
        { name: "members", url: `${base}/settings/members`, content: true },
        { name: "dashboard", url: `${base}/dashboard?period=last_12_months`, content: true },
      ];

      // Reduced motion: entrances, counters and charts are captured in their final state.
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const shot of shots) {
        await page.goto(shot.url);
        await page.waitForLoadState("networkidle");
        await shot.prepare?.(page);
        // Hide the Next.js dev indicator and the text caret.
        await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" });
        await page.mouse.move(0, 899);
        await page.waitForTimeout(800);
        if (shot.full) await page.screenshot({ path: path.join(OUT_DIR, `${locale}-${shot.name}.png`) });
        if (!shot.content) continue;
        // The content area: right of the sidebar, down to the lowest visible element (+ breathing room).
        const clip = await page.evaluate(() => {
          const inset = document.querySelector("[data-slot=sidebar-inset]");
          if (!inset) return null;
          const box = inset.getBoundingClientRect();
          let bottom = box.top + 240;
          for (const el of Array.from(inset.querySelectorAll("main *"))) {
            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            if (rect.height === 0 || style.position === "absolute" || style.visibility === "hidden") continue;
            if (rect.bottom > bottom && rect.bottom <= window.innerHeight) bottom = rect.bottom;
          }
          return { x: box.left, y: box.top, width: box.width, height: Math.min(window.innerHeight, bottom + 36) - box.top };
        });
        if (clip) await page.screenshot({ path: path.join(OUT_DIR, `${locale}-${shot.name}-content.png`), clip });
      }
      writeManifest();
    });
  });
}
