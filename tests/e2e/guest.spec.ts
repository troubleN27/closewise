import { neon } from "@neondatabase/serverless";
import { expect, test, type Page } from "@playwright/test";
import { trackConsoleErrors } from "./helpers";

/**
 * Guest access (guest access SPEC, stage 2): «Try without signing up» → own filled workspace →
 * a deal moves to the next stage → restricted actions are disabled with a tooltip.
 */
const sql = neon(process.env.TEST_DATABASE_URL as string);
let slug = "";

test.beforeAll(async () => {
  // Local runs share one IP: reset today's guest sign-in counters on the test branch so
  // repeated runs do not hit the 10-per-IP limit.
  await sql`delete from guest_signups where day = current_date`;
});

test.afterAll(async () => {
  if (!slug) return;
  const owners = (await sql`
    select m.user_id as "userId" from member m join organization o on o.id = m.organization_id
    where o.slug = ${slug} and o.is_guest
  `) as Array<{ userId: string }>;
  await sql`delete from organization where slug = ${slug} and is_guest`;
  for (const { userId } of owners) await sql`delete from "user" where id = ${userId} and is_anonymous`;
});

function stageColumn(page: Page, stage: string) {
  return page.getByRole("listitem", { name: stage });
}

function locked(page: Page, text: string) {
  return page.locator("[data-guest-locked]").filter({ hasText: text });
}

async function expectLocked(page: Page, text: string) {
  const control = locked(page, text);
  await expect(control).toBeVisible();
  await expect(control.locator("button").first()).toBeDisabled();
  // A cold dev server may still be hydrating the page: hover again until the tooltip opens.
  await expect(async () => {
    await page.mouse.move(0, 0);
    await control.hover();
    await expect(page.getByRole("tooltip")).toContainText("Недоступно в гостевом доступе", { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await page.mouse.move(0, 0);
}

test("guest access: own workspace, deals work, restricted actions are closed", async ({ page }) => {
  test.setTimeout(420_000);
  const consoleErrors = trackConsoleErrors(page);

  await test.step("try without signing up", async () => {
    await page.goto("/ru");
    await page.getByRole("button", { name: "Попробовать без регистрации" }).click();
    await page.waitForURL(/\/ru\/app\/guest-[a-z0-9]+\/dashboard/, { timeout: 120_000 });
    slug = page.url().split("/app/")[1].split("/")[0];
    await expect(page.getByRole("status").filter({ hasText: "Гостевой доступ: пространство удалится через" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Создать аккаунт" })).toBeVisible();
    await expect(page.getByText("Brightline Studio").first()).toBeVisible();
  });

  await test.step("move a deal to the next stage", async () => {
    await page.goto(`/ru/app/${slug}/deals`);
    const handle = stageColumn(page, "Новая заявка").getByRole("button", { name: /^Переместить сделку «/ }).first();
    const label = (await handle.getAttribute("aria-label")) ?? "";
    const title = label.replace(/^Переместить сделку «/, "").replace(/»$/, "");
    expect(title).not.toBe("");

    const announcer = page.locator("[aria-live]").filter({ hasText: `Сделка «${title}»` });
    await handle.focus();
    await page.keyboard.press("Space");
    await expect(announcer).toContainText("этап «Новая заявка»");
    await page.keyboard.press("ArrowRight");
    await expect(announcer).toContainText("этап «Квалификация»");
    const saved = page.waitForResponse((response) => response.request().method() === "POST" && response.url().includes("/deals"));
    await page.keyboard.press("Space");
    expect((await saved).ok()).toBe(true);

    await page.reload();
    await expect(stageColumn(page, "Квалификация").getByText(title)).toBeVisible();
  });

  await test.step("restricted actions are disabled", async () => {
    await page.goto(`/ru/app/${slug}/contacts`);
    await expectLocked(page, "Импорт");

    await page.goto(`/ru/app/${slug}/settings/members`);
    await expectLocked(page, "Пригласить");

    await page.goto(`/ru/app/${slug}/settings`);
    await expectLocked(page, "Удалить пространство");

    await page.goto(`/ru/app/${slug}/settings/profile`);
    await expectLocked(page, "Удалить аккаунт");

    await page.getByRole("button", { name: "Сменить рабочее пространство" }).click();
    await expect(locked(page, "Создать пространство")).toBeVisible();
    await page.keyboard.press("Escape");
  });

  expect(consoleErrors).toEqual([]);
});
