/**
 * Manual guest cleanup (guest access SPEC §4): `npm run guest:cleanup` removes expired guest
 * workspaces and users; `npm run guest:cleanup -- --all` removes every guest workspace.
 * Works on the database from DATABASE_URL (.env.local).
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const all = process.argv.includes("--all");
  const { cleanupGuests } = await import("../src/server/guest-cleanup");
  const result = await cleanupGuests({ all });
  console.log(
    `Guest cleanup${all ? " (--all)" : ""}: ${result.workspaces} workspaces, ${result.users} users, ` +
      `${result.subscriptionsCanceled} Stripe subscriptions canceled, ${result.stripeErrors} Stripe errors`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
