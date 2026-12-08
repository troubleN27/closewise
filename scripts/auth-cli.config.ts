/**
 * Config used only by `npm run auth:generate` to produce `src/db/auth-schema.ts`.
 * The runtime config lives in `src/lib/auth.ts`; both share `auth-schema-options.ts`.
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins/organization";
import { anonymous } from "better-auth/plugins/anonymous";
import {
  authDatabaseOptions,
  organizationSchemaOptions,
  rateLimitStorage,
} from "../src/lib/auth-schema-options";

export const auth = betterAuth({
  ...authDatabaseOptions,
  database: drizzleAdapter({} as never, { provider: "pg" }),
  emailAndPassword: { enabled: true },
  rateLimit: { enabled: true, storage: rateLimitStorage },
  plugins: [organization({ schema: organizationSchemaOptions }), anonymous()],
});
