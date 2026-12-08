import { timingSafeEqual } from "node:crypto";
import { cleanupGuests } from "@/server/guest-cleanup";

// Cleanup touches many rows and Stripe; keep it off the edge and out of any cache.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header ?? "");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/** Daily guest cleanup (guest access SPEC §4), called by Vercel Cron with `Bearer ${CRON_SECRET}`. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not set" }, { status: 500 });
  if (!isAuthorized(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    return Response.json(await cleanupGuests());
  } catch (error) {
    console.error("Guest cleanup failed", error);
    return Response.json({ error: "cleanup failed" }, { status: 500 });
  }
}
