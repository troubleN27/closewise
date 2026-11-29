import { config } from "dotenv";
import { vi } from "vitest";

config({ path: ".env.local", quiet: true });

if (!process.env.TEST_DATABASE_URL) {
  throw new Error("Integration tests need TEST_DATABASE_URL (Neon `test` branch) in .env.local");
}
// Server code reads DATABASE_URL: point it at the test branch before anything imports `@/db`.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.BETTER_AUTH_SECRET ||= "integration-tests-secret-value-0123456789";

// Request-scoped Next.js APIs are not available outside a request.
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
// The signed-in user is controlled per test via `signInAs` from ./helpers.
vi.mock("@/server/session", () => ({
  getSession: vi.fn(async () => null),
  requireSession: vi.fn(),
}));
