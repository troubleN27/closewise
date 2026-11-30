/**
 * Creates (or finds) the Closewise Pro product and its prices in Stripe and configures the
 * Customer Portal (SPEC §7.1, §12). Safe to run again: prices are found by lookup key.
 *
 *   npm run stripe:setup            — prints the price IDs for .env.local
 *   npm run stripe:setup -- --write — also writes them into .env.local
 */
import { config } from "dotenv";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import Stripe from "stripe";
import { PRO_PRICES } from "../src/lib/plans";

config({ path: ".env.local" });

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("STRIPE_SECRET_KEY is not set in .env.local");
  process.exit(1);
}
if (!key.startsWith("sk_test_") && !key.startsWith("rk_test_")) {
  console.error("Use a test mode key (sk_test_…): billing runs in Stripe test mode.");
  process.exit(1);
}

const stripe = new Stripe(key);
const PRODUCT_KEY = "closewise_pro";
const LOOKUP = { month: "closewise_pro_monthly", year: "closewise_pro_yearly" } as const;

async function findOrCreateProduct(): Promise<Stripe.Product> {
  // A plain list, not products.search: search results lag behind for about a minute.
  for await (const product of stripe.products.list({ active: true, limit: 100 })) {
    if (product.metadata?.closewise === PRODUCT_KEY) return product;
  }
  return stripe.products.create({
    name: "Closewise Pro",
    description: "Up to 10 members, unlimited contacts, pipelines and deals, CSV import and all reports.",
    metadata: { closewise: PRODUCT_KEY },
  });
}

async function findOrCreatePrice(product: Stripe.Product, interval: "month" | "year"): Promise<Stripe.Price> {
  const { data } = await stripe.prices.list({ lookup_keys: [LOOKUP[interval]], active: true, limit: 1 });
  const existing = data[0];
  if (existing && existing.product === product.id && existing.unit_amount === PRO_PRICES[interval] * 100) {
    return existing;
  }
  return stripe.prices.create({
    product: product.id,
    currency: "usd",
    unit_amount: PRO_PRICES[interval] * 100,
    recurring: { interval },
    lookup_key: LOOKUP[interval],
    // Moves the lookup key from an outdated price, if there was one.
    transfer_lookup_key: true,
  });
}

/** Portal: switch month/year, cancel at period end, update the card, see invoices. */
async function configurePortal(product: Stripe.Product, prices: string[]) {
  const features: Stripe.BillingPortal.ConfigurationCreateParams.Features = {
    customer_update: { enabled: true, allowed_updates: ["email", "name", "address"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end" },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      products: [{ product: product.id, prices }],
      proration_behavior: "create_prorations",
    },
  };
  const business_profile = { headline: "Closewise — manage your Pro subscription" };
  const { data } = await stripe.billingPortal.configurations.list({ is_default: true, limit: 1 });
  if (data[0]) {
    await stripe.billingPortal.configurations.update(data[0].id, { features, business_profile });
    return data[0].id;
  }
  const created = await stripe.billingPortal.configurations.create({ features, business_profile });
  return created.id;
}

function writeEnv(values: Record<string, string>) {
  const file = ".env.local";
  let text = existsSync(file) ? readFileSync(file, "utf8") : "";
  for (const [name, value] of Object.entries(values)) {
    const line = `${name}=${value}`;
    const pattern = new RegExp(`^${name}=.*$`, "m");
    text = pattern.test(text) ? text.replace(pattern, line) : `${text.replace(/\s*$/, "")}\n${line}\n`;
  }
  writeFileSync(file, text);
}

async function main() {
  const product = await findOrCreateProduct();
  const monthly = await findOrCreatePrice(product, "month");
  const yearly = await findOrCreatePrice(product, "year");
  const portal = await configurePortal(product, [monthly.id, yearly.id]);

  const env = { STRIPE_PRICE_PRO_MONTHLY: monthly.id, STRIPE_PRICE_PRO_YEARLY: yearly.id };
  console.log(`Product: ${product.id}`);
  console.log(`Customer Portal configuration: ${portal}`);
  if (process.argv.includes("--write")) {
    writeEnv(env);
    console.log("Price IDs written to .env.local");
  } else {
    console.log("Add to .env.local:");
    for (const [name, value] of Object.entries(env)) console.log(`${name}=${value}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
