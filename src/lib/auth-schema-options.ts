/**
 * Better Auth options that shape the database schema.
 * Shared by `auth.ts` and the schema-generation config (`scripts/auth-cli.config.ts`),
 * so `npm run auth:generate` always matches the runtime configuration.
 * Keep this file free of server-only imports.
 */
export const authDatabaseOptions = {
  advanced: {
    database: { generateId: "uuid" as const },
  },
  user: {
    additionalFields: {
      locale: { type: "string" as const, required: false, defaultValue: "ru", input: true },
    },
  },
};

export const organizationSchemaOptions = {
  organization: {
    additionalFields: {
      currency: { type: "string" as const, required: true, defaultValue: "USD", input: true },
    },
  },
};

export const rateLimitStorage = "database" as const;
