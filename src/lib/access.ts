import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { can, hasMinRole, isWriteAction, toRole, type Action, type Role } from "@/lib/permissions";
import { effectivePlan, isSeatReadOnly, PLANS, type PlanId, type PlanLimits } from "@/lib/plans";
import { getSession } from "@/server/session";
import { getSeatIndex, getUserWorkspace } from "@/server/workspaces";

export { can } from "@/lib/permissions";

export type WorkspaceContext = {
  userId: string;
  organizationId: string;
  slug: string;
  name: string;
  currency: string;
  logo: string | null;
  role: Role;
  /** Effective plan (SPEC §7.2) — what limits and Pro features follow. */
  plan: PlanId;
  limits: PlanLimits;
  /** A member beyond the Free seat limit after a downgrade: view only (SPEC §7.3). */
  readOnly: boolean;
  /** Guest workspace (guest access SPEC §1): some actions are closed, it is removed after 24 h. */
  isGuest: boolean;
  /** When a guest workspace becomes due for cleanup; null for regular workspaces. */
  guestExpiresAt: Date | null;
};

export type AccessErrorCode = "UNAUTHORIZED" | "NOT_FOUND" | "FORBIDDEN" | "READ_ONLY";

export class AccessError extends Error {
  constructor(public readonly code: AccessErrorCode) {
    super(code);
    this.name = "AccessError";
  }
}

type AccessOptions = { minRole?: Role; action?: Action };

/**
 * Resolves the workspace by slug for the signed-in user. Must start EVERY Server Action
 * and server data load of the app (SPEC §4.1).
 * Throws NOT_FOUND for non-members (existence is not revealed), FORBIDDEN for a role too low
 * and READ_ONLY for a data-changing action by a member in read-only mode.
 */
export async function requireWorkspace(slug: string, options: AccessOptions = {}): Promise<WorkspaceContext> {
  const session = await getSession();
  if (!session) throw new AccessError("UNAUTHORIZED");

  const workspace = typeof slug === "string" && slug ? await getUserWorkspace(session.user.id, slug) : null;
  if (!workspace) throw new AccessError("NOT_FOUND");

  const role = toRole(workspace.role);
  const plan = effectivePlan({ status: workspace.subscriptionStatus, pastDueSince: workspace.pastDueSince });
  const limits = PLANS[plan];
  const readOnly =
    role !== "owner" &&
    Number.isFinite(limits.members) &&
    isSeatReadOnly(
      limits.members,
      await getSeatIndex(workspace.id, workspace.memberId, workspace.memberCreatedAt),
    );

  const ctx: WorkspaceContext = {
    userId: session.user.id,
    organizationId: workspace.id,
    slug: workspace.slug,
    name: workspace.name,
    currency: workspace.currency,
    logo: workspace.logo,
    role,
    plan,
    limits,
    readOnly,
    isGuest: workspace.isGuest === true,
    guestExpiresAt: workspace.guestExpiresAt ?? null,
  };
  assertAccess(ctx, options);
  return ctx;
}

export function assertAccess(ctx: WorkspaceContext, { minRole, action }: AccessOptions) {
  if (minRole && !hasMinRole(ctx.role, minRole)) throw new AccessError("FORBIDDEN");
  if (action && !can(ctx.role, action)) throw new AccessError("FORBIDDEN");
  if (action && ctx.readOnly && isWriteAction(action)) throw new AccessError("READ_ONLY");
}

/** Whether the context's user may run `action` right now (role and read-only mode). */
export function canWrite(ctx: WorkspaceContext, action: Action): boolean {
  return can(ctx.role, action) && !(ctx.readOnly && isWriteAction(action));
}

export function isGuest(ctx: Pick<WorkspaceContext, "isGuest">): boolean {
  return ctx.isGuest;
}

/** Closes an action in a guest workspace (guest access SPEC §3). */
export function assertNotGuest(ctx: Pick<WorkspaceContext, "isGuest">) {
  if (ctx.isGuest) throw new ActionError("GUEST_RESTRICTED");
}

/** Page variant: redirects to sign-in or renders the 404 page instead of throwing. */
export async function requireWorkspacePage(locale: Locale, slug: string, nextPath?: string) {
  try {
    return await requireWorkspace(slug);
  } catch (error) {
    if (error instanceof AccessError) {
      if (error.code === "UNAUTHORIZED") {
        redirect(`/${locale}/sign-in${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
      }
      notFound();
    }
    throw error;
  }
}

/** Extra data for an error code, e.g. which limit was reached. */
export type ActionErrorDetails = { limit?: string };

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; details?: ActionErrorDetails };

/** Error codes a Server Action may return; the UI translates them via `errors.*`. */
export class ActionError extends Error {
  constructor(
    public readonly code: string,
    public readonly details?: ActionErrorDetails,
  ) {
    super(code);
    this.name = "ActionError";
  }
}

/**
 * Wraps a workspace Server Action: checks access, then runs `fn` with the context.
 * Access and ActionError failures become `{ ok: false, error: CODE }`.
 */
export async function workspaceAction<T>(
  slug: string,
  options: AccessOptions,
  fn: (ctx: WorkspaceContext) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const ctx = await requireWorkspace(slug, options);
    return { ok: true, data: await fn(ctx) };
  } catch (error) {
    if (error instanceof AccessError) return { ok: false, error: error.code };
    if (error instanceof ActionError) {
      return error.details ? { ok: false, error: error.code, details: error.details } : { ok: false, error: error.code };
    }
    console.error("Workspace action failed", error);
    return { ok: false, error: "generic" };
  }
}
