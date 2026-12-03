/**
 * Forwards Stripe test-mode webhooks to the local dev server, so a test payment activates Pro.
 * Uses the test key from `.env.local` (no `stripe login` needed) and the Stripe CLI.
 *
 *   npm run stripe:listen                  — forwards to localhost:3000
 *   npm run stripe:listen -- --port 3100   — another port
 */
import { spawn, spawnSync } from "node:child_process";
import { config } from "dotenv";
import { STRIPE_WEBHOOK_EVENTS } from "../src/lib/stripe-events";

config({ path: ".env.local", quiet: true });

const key = process.env.STRIPE_SECRET_KEY ?? "";
if (!key.startsWith("sk_test_") && !key.startsWith("rk_test_")) {
  console.error("A Stripe test key (sk_test_…) is required in .env.local as STRIPE_SECRET_KEY.");
  process.exit(1);
}

const portFlag = process.argv.indexOf("--port");
const port = portFlag > -1 ? Number(process.argv[portFlag + 1]) : 3000;
if (!Number.isInteger(port) || port <= 0) {
  console.error("--port must be a number, e.g. --port 3100");
  process.exit(1);
}

const env = { ...process.env, STRIPE_API_KEY: key };

// The app verifies webhooks with STRIPE_WEBHOOK_SECRET: warn (without printing secrets) when
// the CLI signs with a different one, otherwise every event would be rejected.
const probe = spawnSync("stripe", ["listen", "--print-secret"], { env, encoding: "utf8" });
if (probe.error) {
  console.error("Stripe CLI not found. Install it: winget install Stripe.StripeCli");
  process.exit(1);
}
const cliSecret = probe.stdout.trim();
if (cliSecret && cliSecret !== process.env.STRIPE_WEBHOOK_SECRET) {
  console.warn(
    "Warning: the Stripe CLI signs webhooks with a different secret than STRIPE_WEBHOOK_SECRET in .env.local.\n" +
      "Put the whsec_… value printed below into .env.local and restart `npm run dev`.",
  );
}

const child = spawn(
  "stripe",
  ["listen", "--events", STRIPE_WEBHOOK_EVENTS.join(","), "--forward-to", `localhost:${port}/api/stripe/webhook`],
  { env, stdio: "inherit" },
);
// Killed by a signal (no exit code) counts as a failure.
child.on("exit", (code) => process.exit(code ?? 1));
