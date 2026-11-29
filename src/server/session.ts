import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import type { Locale } from "@/i18n/routing";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** Returns the session or redirects to sign-in (keeping the requested path). */
export async function requireSession(locale: Locale, nextPath?: string) {
  const session = await getSession();
  if (!session) {
    const query = nextPath ? `?next=${encodeURIComponent(nextPath)}` : "";
    redirect(`/${locale}/sign-in${query}`);
  }
  return session;
}
