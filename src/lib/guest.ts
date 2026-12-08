import { GUEST_EMAIL_DOMAIN } from "@/lib/auth-schema-options";

/** How long a guest workspace lives before the daily cleanup may remove it. */
export const GUEST_TTL_MS = 24 * 60 * 60 * 1000;
export const GUEST_PER_IP_DAILY_LIMIT = 10;
export const GUEST_DEFAULT_DAILY_LIMIT = 200;
export const GUEST_WORKSPACE_NAME = "Brightline Studio";

export function isGuestEmail(email: string | null | undefined): boolean {
  return typeof email === "string" && email.toLowerCase().endsWith(`@${GUEST_EMAIL_DOMAIN}`);
}

/** Site-wide daily limit from `GUEST_DAILY_LIMIT`, falling back to 200 for missing or bad values. */
export function guestDailyLimit(value = process.env.GUEST_DAILY_LIMIT): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : GUEST_DEFAULT_DAILY_LIMIT;
}

/** Client IP from proxy headers (Vercel sets `x-forwarded-for`); null when unknown. */
export function clientIpFrom(headers: Pick<Headers, "get">): string | null {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || headers.get("x-real-ip")?.trim();
  return ip || null;
}

/** Whole hours left until cleanup, at least 1; 0 once the time has passed. */
export function guestHoursLeft(expiresAt: Date, now: Date = new Date()): number {
  const ms = expiresAt.getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.max(1, Math.floor(ms / (60 * 60 * 1000)));
}
