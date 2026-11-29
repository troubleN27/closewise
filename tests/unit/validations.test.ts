import { describe, expect, it } from "vitest";
import { resetPasswordSchema, safeRedirectPath, signUpSchema } from "@/lib/validations/auth";
import { createWorkspaceSchema, inviteSchema } from "@/lib/validations/workspace";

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
    expect(createWorkspaceSchema.safeParse({ name: "Acme", currency: "RUB" }).success).toBe(true);
    expect(createWorkspaceSchema.safeParse({ name: "Acme", currency: "JPY" }).success).toBe(false);
  });

  it("requires a name of at least 2 characters", () => {
    expect(createWorkspaceSchema.safeParse({ name: " A ", currency: "USD" }).success).toBe(false);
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
});
