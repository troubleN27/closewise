import createMiddleware from "next-intl/middleware";
import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { routing, toLocale } from "@/i18n/routing";

const handleI18nRouting = createMiddleware(routing);

const PROTECTED_SECTIONS = new Set(["app", "onboarding"]);

/**
 * Optimistic auth gate: redirects to sign-in when there is no session cookie.
 * The real session and membership checks happen on the server in layouts and actions.
 */
export default function proxy(request: NextRequest) {
  const [, maybeLocale, section, ...rest] = request.nextUrl.pathname.split("/");

  if (section && PROTECTED_SECTIONS.has(section) && !getSessionCookie(request)) {
    const locale = toLocale(maybeLocale);

    // An invalid email-verification link lands on `/{locale}/app?error=…` without a session.
    const verificationError = request.nextUrl.searchParams.get("error");
    if (section === "app" && rest.length === 0 && verificationError) {
      const url = new URL(`/${locale}/verify-email`, request.url);
      url.searchParams.set("error", verificationError);
      return NextResponse.redirect(url);
    }

    const signInUrl = new URL(`/${locale}/sign-in`, request.url);
    signInUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  return handleI18nRouting(request);
}

export const config = {
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
