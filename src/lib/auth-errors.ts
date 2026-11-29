"use client";

import { useTranslations } from "next-intl";

type AuthError = { code?: string; status?: number; message?: string } | null | undefined;

/** Maps Better Auth error codes to translated, user-facing messages. */
export function useAuthErrorMessage() {
  const t = useTranslations("errors");
  return (error: AuthError) => {
    if (error?.status === 429) return t("TOO_MANY_REQUESTS");
    const code = error?.code;
    if (code && t.has(code as Parameters<typeof t.has>[0])) {
      return t(code as Parameters<typeof t>[0]);
    }
    return t("generic");
  };
}
