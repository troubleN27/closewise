"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { toLocale } from "@/i18n/routing";
import { auth } from "@/lib/auth";
import { clientIpFrom } from "@/lib/guest";
import { consumeGuestQuota, createGuestWorkspace } from "@/server/guest";
import { getSession } from "@/server/session";
import { listUserWorkspaces } from "@/server/workspaces";

type GuestStartResult = { ok: false; error: "GUEST_LIMIT" | "generic" };

/**
 * «Try without signing up» (guest access SPEC §2): checks the daily limits, signs in a new
 * guest user and opens their own filled workspace. A visitor who is already signed in goes
 * to their workspace instead.
 */
export async function startGuestSession(localeInput: string): Promise<GuestStartResult> {
  const locale = toLocale(localeInput);
  const session = await getSession();
  if (session) {
    const [workspace] = await listUserWorkspaces(session.user.id);
    redirect(workspace ? `/${locale}/app/${workspace.slug}/dashboard` : `/${locale}/app`);
  }

  const requestHeaders = await headers();
  const ip = clientIpFrom(requestHeaders) ?? "unknown";
  if (!(await consumeGuestQuota(ip))) return { ok: false, error: "GUEST_LIMIT" };

  let slug: string;
  try {
    const signedIn = await auth.api.signInAnonymous({ headers: requestHeaders });
    if (!signedIn) return { ok: false, error: "generic" };
    ({ slug } = await createGuestWorkspace({ userId: signedIn.user.id, locale }));
  } catch (error) {
    console.error("startGuestSession failed", error);
    return { ok: false, error: "generic" };
  }
  redirect(`/${locale}/app/${slug}/dashboard`);
}
