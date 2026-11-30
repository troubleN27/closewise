/**
 * Role permissions (SPEC §4.2). The single source of truth for what each role may do.
 * Pure module: used on the server for enforcement and on the client to hide controls.
 */
export const ROLES = ["member", "admin", "owner"] as const;
export type Role = (typeof ROLES)[number];

/** Roles that can be granted through invitations or role changes (there is one owner). */
export const ASSIGNABLE_ROLES = ["member", "admin"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export type Action =
  /** Contacts, companies, deals, tasks, notes: view, create, edit (including others'). */
  | "record.view"
  | "record.create"
  | "record.edit"
  /** Delete contacts, companies, deals (members may only edit others' records). */
  | "record.delete"
  /** Edit or delete notes written by someone else. */
  | "note.manageOthers"
  /** Delete tasks someone else created and that are assigned to someone else. */
  | "task.deleteOthers"
  | "csv.export"
  | "csv.import"
  | "pipelines.manage"
  /** Invitations, role changes, removing members (admins cannot touch the owner). */
  | "members.manage"
  | "workspace.settings"
  | "billing.manage"
  | "workspace.delete";

const MIN_ROLE: Record<Action, Role> = {
  "record.view": "member",
  "record.create": "member",
  "record.edit": "member",
  "record.delete": "admin",
  "note.manageOthers": "admin",
  "task.deleteOthers": "admin",
  "csv.export": "member",
  "csv.import": "admin",
  "pipelines.manage": "admin",
  "members.manage": "admin",
  "workspace.settings": "admin",
  "billing.manage": "owner",
  "workspace.delete": "owner",
};

/** Actions that change data — refused for a member in read-only mode (SPEC §7.3). */
const WRITE_ACTIONS: ReadonlySet<Action> = new Set<Action>([
  "record.create",
  "record.edit",
  "record.delete",
  "note.manageOthers",
  "task.deleteOthers",
  "csv.import",
  "pipelines.manage",
  "members.manage",
  "workspace.settings",
]);

export function isWriteAction(action: Action): boolean {
  return WRITE_ACTIONS.has(action);
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** Unknown roles are treated as the least privileged one. */
export function toRole(value: unknown): Role {
  return isRole(value) ? value : "member";
}

export function roleRank(role: Role): number {
  return ROLES.indexOf(role);
}

export function hasMinRole(role: Role, minRole: Role): boolean {
  return roleRank(role) >= roleRank(minRole);
}

export function can(role: Role, action: Action): boolean {
  return hasMinRole(role, MIN_ROLE[action]);
}

/** Whether `actor` may change the role of, or remove, a member with `target` role. */
export function canManageMember(actor: Role, target: Role): boolean {
  if (!can(actor, "members.manage")) return false;
  // Nobody manages the owner; an admin manages admins and members.
  return target !== "owner";
}

/** Members delete tasks they created or are assigned; admins and the owner delete any task. */
export function canDeleteTask(
  role: Role,
  userId: string,
  task: { createdBy: string | null; assigneeId: string | null },
): boolean {
  return can(role, "task.deleteOthers") || task.createdBy === userId || task.assigneeId === userId;
}
