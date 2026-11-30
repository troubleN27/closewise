import { describe, expect, it } from "vitest";
import { resetPasswordSchema, safeRedirectPath, signUpSchema } from "@/lib/validations/auth";
import { createWorkspaceSchema, inviteSchema } from "@/lib/validations/workspace";
import {
  MAX_IMAGE_BYTES,
  changePasswordSchema,
  imageSchema,
  inviteMemberSchema,
  memberRoleSchema,
  profileSchema,
  workspaceSettingsSchema,
} from "@/lib/validations/settings";
import { invitationState } from "@/lib/invitations";

describe("signUpSchema", () => {
  it("normalizes email and accepts valid input", () => {
    const result = signUpSchema.parse({ name: " Anna ", email: " Anna@Example.COM ", password: "12345678" });
    expect(result).toEqual({ name: "Anna", email: "anna@example.com", password: "12345678" });
  });

  it("rejects short passwords with a translation key", () => {
    const result = signUpSchema.safeParse({ name: "Anna", email: "anna@example.com", password: "1234567" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("passwordMin");
  });
});

describe("resetPasswordSchema", () => {
  it("requires matching passwords", () => {
    const result = resetPasswordSchema.safeParse({ password: "12345678", confirm: "87654321" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["confirm"]);
  });
});

describe("createWorkspaceSchema", () => {
  it("accepts supported currencies only", () => {
    expect(createWorkspaceSchema.safeParse({ name: "Acme", currency: "RUB", withSamples: true }).success).toBe(true);
    expect(createWorkspaceSchema.safeParse({ name: "Acme", currency: "JPY", withSamples: true }).success).toBe(false);
  });

  it("requires a name of at least 2 characters", () => {
    expect(createWorkspaceSchema.safeParse({ name: " A ", currency: "USD", withSamples: false }).success).toBe(false);
  });
});

describe("inviteSchema", () => {
  it("allows empty rows but rejects invalid emails", () => {
    expect(inviteSchema.safeParse({ invites: [{ email: "", role: "member" }] }).success).toBe(true);
    expect(inviteSchema.safeParse({ invites: [{ email: "nope", role: "member" }] }).success).toBe(false);
  });

  it("does not allow inviting as owner", () => {
    expect(inviteSchema.safeParse({ invites: [{ email: "a@b.co", role: "owner" }] }).success).toBe(false);
  });
});

describe("safeRedirectPath", () => {
  it("allows relative paths only", () => {
    expect(safeRedirectPath("/ru/app/acme")).toBe("/ru/app/acme");
    expect(safeRedirectPath("//evil.example")).toBeNull();
    expect(safeRedirectPath("https://evil.example")).toBeNull();
    expect(safeRedirectPath("/\\evil.example")).toBeNull();
    expect(safeRedirectPath(null)).toBeNull();
  });

  it("rejects control characters and whitespace that browsers strip", () => {
    expect(safeRedirectPath("/\t/evil.example")).toBeNull();
    expect(safeRedirectPath("/\n/evil.example")).toBeNull();
    expect(safeRedirectPath("/\r/evil.example")).toBeNull();
    expect(safeRedirectPath("/ /evil.example")).toBeNull();
    expect(safeRedirectPath("/\u0000/evil.example")).toBeNull();
  });

  it("rejects paths that normalize to protocol-relative URLs", () => {
    expect(safeRedirectPath("/.//evil.example")).toBeNull();
    expect(safeRedirectPath("/a/..//evil.example")).toBeNull();
    expect(safeRedirectPath("/%2e//evil.example")).toBeNull();
  });

  it("keeps query and hash of same-origin paths", () => {
    expect(safeRedirectPath("/en/app/acme/deals?view=list#top")).toBe("/en/app/acme/deals?view=list#top");
  });
});

describe("settings schemas", () => {
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

  it("accepts small image data URLs and null", () => {
    expect(imageSchema.safeParse(png).success).toBe(true);
    expect(profileSchema.safeParse({ name: "Anna", image: null, locale: "ru" }).success).toBe(true);
    expect(profileSchema.safeParse({ name: "Anna", locale: "en" }).success).toBe(true);
  });

  it("rejects other images, URLs and oversized data", () => {
    expect(imageSchema.safeParse("data:image/svg+xml;base64,PHN2Zz4=").error?.issues[0].message).toBe("imageInvalid");
    expect(imageSchema.safeParse("https://example.com/a.png").success).toBe(false);
    const big = `data:image/webp;base64,${"A".repeat(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 8)}`;
    expect(imageSchema.safeParse(big).error?.issues.some((i) => i.message === "imageTooLarge")).toBe(true);
  });

  it("never allows the owner role in invitations or role changes", () => {
    expect(inviteMemberSchema.safeParse({ email: "a@b.co", role: "owner" }).success).toBe(false);
    expect(inviteMemberSchema.parse({ email: " A@B.co ", role: "admin" })).toEqual({ email: "a@b.co", role: "admin" });
    expect(
      memberRoleSchema.safeParse({ memberId: "7b0a3c1e-1d2f-4a5b-8c9d-0e1f2a3b4c5d", role: "owner" }).success,
    ).toBe(false);
  });

  it("validates workspace settings", () => {
    expect(workspaceSettingsSchema.safeParse({ name: "A", currency: "USD" }).error?.issues[0].message).toBe("nameMin");
    expect(workspaceSettingsSchema.safeParse({ name: "Acme", currency: "JPY", withSamples: true }).success).toBe(false);
  });

  it("requires matching new passwords", () => {
    const result = changePasswordSchema.safeParse({ currentPassword: "x", newPassword: "12345678", confirm: "1234567" });
    expect(result.error?.issues[0].message).toBe("passwordMismatch");
  });
});

describe("invitationState", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  it("maps status and expiry", () => {
    expect(invitationState("pending", new Date("2026-12-01T00:00:00Z"), now)).toBe("active");
    expect(invitationState("pending", new Date("2026-11-30T11:59:59Z"), now)).toBe("expired");
    expect(invitationState("accepted", new Date("2026-12-01T00:00:00Z"), now)).toBe("used");
    expect(invitationState("canceled", new Date("2026-12-01T00:00:00Z"), now)).toBe("canceled");
    expect(invitationState("rejected", new Date("2026-12-01T00:00:00Z"), now)).toBe("canceled");
  });
});
