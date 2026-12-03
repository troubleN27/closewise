import { expect, test, type Page } from "@playwright/test";
import { cleanupAccount, newAccount, signUp, trackConsoleErrors, waitForMail } from "./helpers";

/**
 * The main path of a new customer (SPEC §13, Stage 7): sign up → onboarding with sample data →
 * create a deal and move it to another stage → invite a member → hit the Free limit →
 * Pro via Stripe Checkout with a test card → the limit is gone.
 */
const owner = newAccount("owner");
const colleague = newAccount("colleague");
let slug = "";

test.afterAll(async () => {
  await cleanupAccount(owner.email);
});

test("new customer: samples, deals, team and Pro", async ({ page }) => {
  // A long path through a dev server that compiles each page on first visit, plus Stripe Checkout.
  test.setTimeout(420_000);
  const consoleErrors = trackConsoleErrors(page);

  await test.step("sign up and confirm the email", async () => {
    await signUp(page, owner);
    await expect(page).toHaveURL(/\/ru\/onboarding/);
  });

  await test.step("onboarding with sample data", async () => {
    await page.getByLabel("Название").fill("Студия E2E");
    await expect(page.getByRole("radio", { name: "Начать с примерами" })).toBeChecked();
    await page.getByRole("button", { name: "Создать пространство" }).click();
    await page.getByRole("button", { name: "Пропустить" }).click();
    await page.waitForURL(/\/ru\/app\/[^/]+\/dashboard/);
    slug = page.url().split("/app/")[1].split("/")[0];

    // Sample data fills the dashboard: 12 open deals of the standard pipeline.
    await expect(page.getByText("12 сделок")).toBeVisible();
  });

  const title = "Сделка из e2e-теста";

  await test.step("create a deal", async () => {
    await page.goto(`/ru/app/${slug}/deals`);
    await page.getByRole("button", { name: "Новая сделка" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Название").fill(title);
    await sheet.getByLabel("Сумма").fill("150000");
    await sheet.getByRole("button", { name: "Сохранить" }).click();
    await expect(page.getByText("Сделка создана")).toBeVisible();
    await expect(stageColumn(page, "Новая заявка").getByText(title)).toBeVisible();
  });

  await test.step("move the deal to the next stage with the keyboard", async () => {
    const handle = page.getByRole("button", { name: `Переместить сделку «${title}»` });
    // dnd-kit announces every keyboard step in a live region; wait for each before the next key.
    const announcer = page.locator("[aria-live]").filter({ hasText: `Сделка «${title}»` });
    await handle.focus();
    await page.keyboard.press("Space");
    await expect(announcer).toContainText("этап «Новая заявка»");
    await page.keyboard.press("ArrowRight");
    await expect(announcer).toContainText("этап «Квалификация»");
    // The board moves the card at once and saves it with a Server Action (POST) in the background.
    const saved = page.waitForResponse((response) => response.request().method() === "POST" && response.url().includes("/deals"));
    await page.keyboard.press("Space");
    await expect(stageColumn(page, "Квалификация").getByText(title)).toBeVisible();
    expect((await saved).ok()).toBe(true);

    // The new stage is saved: it survives a reload.
    await page.reload();
    await expect(stageColumn(page, "Квалификация").getByText(title)).toBeVisible();
    await expect(stageColumn(page, "Новая заявка").getByText(title)).toHaveCount(0);
  });

  await test.step("a slow mouse drag along a column border does not loop", async () => {
    // Regression: a card held on the border jumped between two columns forever
    // ("Maximum update depth exceeded"). The drag is cancelled with Escape, nothing is saved.
    const card = await stageColumn(page, "Новая заявка").locator("article").first().boundingBox();
    const from = await stageColumn(page, "Новая заявка").boundingBox();
    const to = await stageColumn(page, "Квалификация").boundingBox();
    if (!card || !from || !to) throw new Error("The board is not on screen");
    await page.mouse.move(card.x + card.width / 2, card.y + card.height - 10);
    await page.mouse.down();
    await page.mouse.move(card.x + card.width / 2 + 10, card.y + card.height, { steps: 3 });
    const border = (from.x + from.width + to.x) / 2;
    // Back and forth over the border a few times, slowly — the way a hesitating hand drags.
    for (let pass = 0; pass < 3; pass++) {
      for (let dx = -160; dx <= 160; dx += 8) {
        await page.mouse.move(border + (pass % 2 ? -dx : dx), card.y + 40);
        await page.waitForTimeout(16);
      }
    }
    await page.keyboard.press("Escape");
    await page.mouse.up();
    expect(consoleErrors).toEqual([]);
  });

  await test.step("invite a colleague", async () => {
    await page.goto(`/ru/app/${slug}/settings/members`);
    await page.getByRole("button", { name: "Пригласить", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email").fill(colleague.email);
    await dialog.getByRole("button", { name: "Отправить приглашение" }).click();
    await expect(page.getByText(`Приглашение отправлено на ${colleague.email}`)).toBeVisible();
    const invitation = await waitForMail(colleague.email);
    expect(invitation.actionUrl).toContain("/accept-invitation/");
  });

  await test.step("Free allows one pipeline", async () => {
    await createPipeline(page, "Партнёры");
    const dialog = page.getByRole("dialog").filter({ hasText: "Достигнут лимит тарифа Free" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("link", { name: "Перейти на Pro" }).click();
    await page.waitForURL(/\/settings\/billing/);
  });

  await test.step("upgrade to Pro with a Stripe test card", async () => {
    await page.getByRole("button", { name: "Перейти на Pro" }).click();
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 });
    await payWithTestCard(page, owner.name);
    await page.waitForURL(/\/settings\/billing\?checkout=success/, { timeout: 90_000 });
    // The webhook (forwarded by `stripe listen`) switches the workspace to Pro.
    await expect(page.getByText("Пробный период").first()).toBeVisible({ timeout: 60_000 });
  });

  await test.step("the pipeline limit is gone", async () => {
    await createPipeline(page, "Партнёры");
    await expect(page.getByText("Воронка создана")).toBeVisible();
    await expect(page.getByText("Партнёры").first()).toBeVisible();
  });

  expect(consoleErrors).toEqual([]);
});

function stageColumn(page: Page, stage: string) {
  return page.getByRole("listitem", { name: stage });
}

async function createPipeline(page: Page, name: string) {
  await page.goto(`/ru/app/${slug}/settings/pipelines`);
  await page.getByRole("button", { name: "Новая воронка" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название").fill(name);
  await dialog.getByRole("button", { name: "Сохранить" }).click();
}

/** Stripe-hosted Checkout in test mode: the published test card 4242 4242 4242 4242. */
async function payWithTestCard(page: Page, name: string) {
  const cardTab = page.getByTestId("card-accordion-item-button");
  if (await cardTab.isVisible().catch(() => false)) await cardTab.click();
  await fillField(page, /Номер карты|Card number/i, "4242 4242 4242 4242");
  await fillField(page, /ММ \/ ГГ|MM \/ YY|Срок|Expir/i, "12 / 34");
  await fillField(page, /Код безопасности|CVC|Security code/i, "123");
  await fillField(page, /Имя и фамилия|Cardholder|Full name on card/i, name);
  const postal = page.getByRole("textbox", { name: /Почтовый индекс|ZIP|Postal/i });
  if (await postal.isVisible().catch(() => false)) await postal.fill("10001");
  await clickInAnyFrame(page, '[data-testid="payment-form-submit-button"], [data-testid="hosted-payment-submit-button"]');
}

async function clickInAnyFrame(page: Page, selector: string) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames()) {
      const button = frame.locator(selector).filter({ visible: true });
      if ((await button.count()) > 0) {
        await button.first().click();
        return;
      }
    }
    await page.waitForTimeout(500);
  }
  throw new Error(`Checkout button ${selector} not found`);
}

/** Checkout may render card fields in its page or inside a secure iframe: look in every frame. */
async function fillField(page: Page, label: RegExp, value: string) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    for (const frame of page.frames()) {
      const byLabel = frame.getByRole("textbox", { name: label });
      const field = (await byLabel.count()) > 0 ? byLabel : frame.getByPlaceholder(label);
      if ((await field.count()) > 0 && (await field.first().isVisible())) {
        await field.first().fill(value);
        return;
      }
    }
    await page.waitForTimeout(500);
  }
  throw new Error(`Checkout field ${label} not found`);
}
