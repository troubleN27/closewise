import { describe, expect, it } from "vitest";
import { can, canManageMember, hasMinRole, toRole, type Action, type Role } from "@/lib/permissions";

// SPEC §4.2 matrix: [action, member, admin, owner]
const MATRIX: [Action, boolean, boolean, boolean][] = [
  ["record.view", true, true, true],
  ["record.create", true, true, true],
  ["record.edit", true, true, true],
  ["record.delete", false, true, true],
  ["note.manageOthers", false, true, true],
  ["task.deleteOthers", false, true, true],
  ["csv.export", true, true, true],
  ["csv.import", false, true, true],
  ["pipelines.manage", false, true, true],
  ["members.manage", false, true, true],
  ["workspace.settings", false, true, true],
  ["billing.manage", false, false, true],
  ["workspace.delete", false, false, true],
];

describe("can", () => {
  it.each(MATRIX)("%s → member %s, admin %s, owner %s", (action, member, admin, owner) => {
    expect(can("member", action)).toBe(member);
    expect(can("admin", action)).toBe(admin);
    expect(can("owner", action)).toBe(owner);
  });
});

describe("canManageMember", () => {
  const cases: [Role, Role, boolean][] = [
    ["owner", "admin", true],
    ["owner", "member", true],
    ["owner", "owner", false],
    ["admin", "admin", true],
    ["admin", "member", true],
    ["admin", "owner", false],
    ["member", "member", false],
    ["member", "admin", false],
  ];
  it.each(cases)("%s manages %s → %s", (actor, target, expected) => {
    expect(canManageMember(actor, target)).toBe(expected);
  });
});

describe("roles", () => {
  it("orders roles", () => {
    expect(hasMinRole("owner", "admin")).toBe(true);
    expect(hasMinRole("admin", "owner")).toBe(false);
    expect(hasMinRole("member", "member")).toBe(true);
  });

  it("treats unknown roles as member", () => {
    expect(toRole("superuser")).toBe("member");
    expect(toRole(undefined)).toBe("member");
    expect(toRole("admin")).toBe("admin");
  });
});
