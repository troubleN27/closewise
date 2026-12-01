import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { cleanupAccount, markWorkspacePro, newAccount, signUp } from "./helpers";

/**
 * `npm run screenshots`: real captures of the app with sample data, RU and EN, at 2x density.
 * They are the raw material of the staged site scenes: `scenes/` (Remotion) crops them, adds the
 * cursor, highlights and floating cards and renders the stills to `public/scenes/` (SPEC §9).
 */
const OUT_DIR = path.resolve("scenes/public/captures");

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
    contact: "Андрей Смирнов",
    activityTab: "Активность",
  },
  en: {
    owner: "Emma Collins",
    email: "emma.collins@northpeak.example",
    workspace: "Northpeak Studio",
    workspaceLabel: "Name",
    create: "Create workspace",
    skip: "Skip",
    deal: "Annual logistics contract",
    contact: "James Carter",
    activityTab: "Activity",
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
      await page.goto(`${base}/contacts`);
      const contactHref = await page.getByRole("link", { name: texts.contact }).first().getAttribute("href");
      expect(dealHref && contactHref).toBeTruthy();

      const shots: Array<{ name: string; url: string; prepare?: (page: Page) => Promise<void> }> = [
        { name: "deals", url: `${base}/deals` },
        { name: "deal", url: dealHref as string },
        { name: "contacts", url: `${base}/contacts` },
        {
          name: "contact",
          url: contactHref as string,
          prepare: async (current) => {
            await current.getByRole("tab", { name: texts.activityTab }).click();
            await current.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          },
        },
        { name: "tasks", url: `${base}/tasks` },
        { name: "members", url: `${base}/settings/members` },
        { name: "dashboard", url: `${base}/dashboard?period=last_12_months` },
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
        await page.screenshot({ path: path.join(OUT_DIR, `${locale}-${shot.name}.png`) });
      }
    });
  });
}
