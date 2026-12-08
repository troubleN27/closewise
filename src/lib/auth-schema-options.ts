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
      // Guest access: set only on the server, never from client input.
      isGuest: { type: "boolean" as const, required: false as const, defaultValue: false, input: false as const },
      guestExpiresAt: { type: "date" as const, required: false as const, input: false as const },
    },
  },
};

/** Guest users get a non-deliverable address on this reserved domain (RFC 2606 `.invalid`). */
export const GUEST_EMAIL_DOMAIN = "guest.closewise.invalid";

export const rateLimitStorage = "database" as const;
