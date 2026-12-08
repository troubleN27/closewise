import { describe, expect, it } from "vitest";
import { clientIpFrom, guestDailyLimit, guestHoursLeft, isGuestEmail } from "@/lib/guest";

describe("guest helpers", () => {
  it("recognises only the guest email domain", () => {
    expect(isGuestEmail("guest-1@guest.closewise.invalid")).toBe(true);
    expect(isGuestEmail("Guest-1@GUEST.closewise.invalid")).toBe(true);
    expect(isGuestEmail("anna@closewise.app")).toBe(false);
    expect(isGuestEmail("x@evil-guest.closewise.invalid.com")).toBe(false);
    expect(isGuestEmail(null)).toBe(false);
  });

  it("takes the first forwarded address, then x-real-ip", () => {
    expect(clientIpFrom(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe("203.0.113.5");
    expect(clientIpFrom(new Headers({ "x-real-ip": " 198.51.100.7 " }))).toBe("198.51.100.7");
    expect(clientIpFrom(new Headers())).toBeNull();
  });

  it("reads the site-wide daily limit with a safe default", () => {
    expect(guestDailyLimit("50")).toBe(50);
    expect(guestDailyLimit(undefined)).toBe(200);
    expect(guestDailyLimit("abc")).toBe(200);
    expect(guestDailyLimit("0")).toBe(200);
  });

  it("counts whole hours left, at least one until the deadline", () => {
    const now = new Date("2026-12-08T10:00:00Z");
    expect(guestHoursLeft(new Date("2026-12-09T10:00:00Z"), now)).toBe(24);
    expect(guestHoursLeft(new Date("2026-12-09T09:30:00Z"), now)).toBe(23);
    expect(guestHoursLeft(new Date("2026-12-08T10:10:00Z"), now)).toBe(1);
    expect(guestHoursLeft(new Date("2026-12-08T09:00:00Z"), now)).toBe(0);
  });
});
