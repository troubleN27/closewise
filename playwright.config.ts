import path from "node:path";
import { config as loadEnv } from "dotenv";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (SPEC §13, Stage 7). They start their own dev server on port 3100 against
 * the Neon `test` branch, capture emails into files instead of sending them, and forward
 * Stripe test-mode webhooks with the Stripe CLI using the test key from `.env.local`.
 */
loadEnv({ path: ".env.local", quiet: true });

const E2E_PORT = 3100;
const E2E_URL = `http://localhost:${E2E_PORT}`;
const MAIL_DIR = path.resolve(".e2e/mail");

/** Webhook events the app handles (SPEC §7.5). */
const STRIPE_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "customer.subscription.trial_will_end",
].join(",");

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL is required for end-to-end tests (.env.local)");
const stripeKey = process.env.STRIPE_SECRET_KEY ?? "";
if (!stripeKey.startsWith("sk_test_")) throw new Error("A Stripe test key (sk_test_…) is required for end-to-end tests");

const chrome = { ...devices["Desktop Chrome"], channel: "chrome" };

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: E2E_URL,
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "e2e", testMatch: /.*\.spec\.ts/, use: chrome },
    // Site screenshots: `npm run screenshots` (not part of `npm run test:e2e`).
    { name: "screenshots", testMatch: /screenshots\.shot\.ts/, use: chrome },
  ],
  webServer: [
    {
      // Started first: its "Ready!" line carries the webhook signing secret, which the named
      // group stores in process.env.STRIPE_WEBHOOK_SECRET for the app server below.
      command: `stripe listen --events ${STRIPE_EVENTS} --forward-to localhost:${E2E_PORT}/api/stripe/webhook`,
      env: { STRIPE_API_KEY: stripeKey },
      // RegExp constructor: the project's TS target (ES2017) has no named-group literals.
      wait: { stderr: new RegExp("signing secret is (?<stripe_webhook_secret>whsec_[A-Za-z0-9]+)") },
      stdout: "ignore",
      stderr: "ignore",
      timeout: 60_000,
      reuseExistingServer: false,
    },
    {
      command: `npx next dev --port ${E2E_PORT}`,
      url: `${E2E_URL}/ru`,
      timeout: 180_000,
      reuseExistingServer: false,
      stdout: "ignore",
      stderr: "pipe",
      env: {
        NEXT_DIST_DIR: ".next-e2e",
        DATABASE_URL: testDatabaseUrl,
        BETTER_AUTH_URL: E2E_URL,
        NEXT_PUBLIC_APP_URL: E2E_URL,
        MAIL_CAPTURE_DIR: MAIL_DIR,
      },
    },
  ],
});
