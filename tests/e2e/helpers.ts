import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import Stripe from "stripe";
import { expect, type Page } from "@playwright/test";

export const MAIL_DIR = path.resolve(".e2e/mail");

export type CapturedMail = { to: string; subject: string; actionUrl: string | null };

/** A fresh account for one test run; the password is generated and never leaves the test. */
export function newAccount(prefix: string, name = "Анна Тестова") {
  const id = randomUUID().slice(0, 8);
  return {
    name,
    email: `e2e-${prefix}-${id}@closewise.test`,
    password: `E2e-${randomUUID()}`,
  };
}

/** Waits for an email captured by the app (`MAIL_CAPTURE_DIR`) and returns it. */
export async function waitForMail(to: string, timeoutMs = 30_000): Promise<CapturedMail> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const files = await readdir(MAIL_DIR).catch(() => [] as string[]);
    for (const file of files.sort().reverse()) {
      const mail = JSON.parse(await readFile(path.join(MAIL_DIR, file), "utf8")) as CapturedMail;
      if (mail.to === to) return mail;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No email to ${to} within ${timeoutMs} ms`);
}

/** Collects browser console errors (except dev-only HMR noise) to assert a clean page. */
export function trackConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (/hmr|webpack-hmr|Fast Refresh/i.test(text)) return;
    errors.push(text);
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

const SIGN_UP_LABELS = {
  ru: { name: "Имя", password: "Пароль", submit: "Зарегистрироваться", sent: "Проверьте почту" },
  en: { name: "Name", password: "Password", submit: "Sign up", sent: "Check your inbox" },
} as const;

/** Signs up through the UI (in `locale`) and confirms the email with the captured link. */
export async function signUp(page: Page, account: ReturnType<typeof newAccount>, locale: "ru" | "en" = "ru") {
  const labels = SIGN_UP_LABELS[locale];
  await page.goto(`/${locale}/sign-up`);
  await page.getByLabel(labels.name, { exact: true }).fill(account.name);
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel(labels.password, { exact: true }).fill(account.password);
  await page.getByRole("button", { name: labels.submit }).click();
  await expect(page.getByRole("heading", { name: labels.sent })).toBeVisible();

  const mail = await waitForMail(account.email);
  expect(mail.actionUrl).toBeTruthy();
  // The link points to the app URL of the e2e server.
  await page.goto(mail.actionUrl as string);
}

/**
 * Removes what a run created in the Neon `test` branch (CRM data cascades from the workspace)
 * and cancels its Stripe test-mode subscription.
 */
export async function cleanupAccount(email: string) {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl) return;
  const sql = neon(databaseUrl);
  const workspaces = (await sql`
    select o.id, s.stripe_subscription_id as "subscriptionId"
    from organization o
    join member m on m.organization_id = o.id
    join "user" u on u.id = m.user_id
    left join subscriptions s on s.organization_id = o.id
    where u.email = ${email} and m.role = 'owner'
  `) as Array<{ id: string; subscriptionId: string | null }>;

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (stripeKey?.startsWith("sk_test_")) {
    const stripe = new Stripe(stripeKey);
    for (const { subscriptionId } of workspaces) {
      if (subscriptionId) await stripe.subscriptions.cancel(subscriptionId).catch(() => undefined);
    }
  }
  for (const { id } of workspaces) await sql`delete from organization where id = ${id}`;
  await sql`delete from "user" where email = ${email}`;
}

/** Gives a workspace an active Pro subscription straight in the database (screenshots only). */
export async function markWorkspacePro(slug: string) {
  const sql = neon(process.env.TEST_DATABASE_URL as string);
  await sql`
    update subscriptions set plan = 'pro', status = 'active'
    where organization_id = (select id from organization where slug = ${slug})
  `;
}
