import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { can, hasMinRole, toRole, type Action, type Role } from "@/lib/permissions";
import { getSession } from "@/server/session";
import { getUserWorkspace } from "@/server/workspaces";

export { can } from "@/lib/permissions";

export type WorkspaceContext = {
  userId: string;
  organizationId: string;
  slug: string;
  name: string;
  currency: string;
  logo: string | null;
  role: Role;
  /** Stored plan. The effective plan and limits (SPEC §7) arrive with billing. */
  plan: "free" | "pro";
};

export type AccessErrorCode = "UNAUTHORIZED" | "NOT_FOUND" | "FORBIDDEN";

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
 * Throws NOT_FOUND for non-members (existence is not revealed) and FORBIDDEN for a role too low.
 */
export async function requireWorkspace(slug: string, options: AccessOptions = {}): Promise<WorkspaceContext> {
  const session = await getSession();
  if (!session) throw new AccessError("UNAUTHORIZED");

  const workspace = typeof slug === "string" && slug ? await getUserWorkspace(session.user.id, slug) : null;
  if (!workspace) throw new AccessError("NOT_FOUND");

  const ctx: WorkspaceContext = {
    userId: session.user.id,
    organizationId: workspace.id,
    slug: workspace.slug,
    name: workspace.name,
    currency: workspace.currency,
    logo: workspace.logo,
    role: toRole(workspace.role),
    plan: workspace.plan === "pro" ? "pro" : "free",
  };
  assertAccess(ctx, options);
  return ctx;
}

export function assertAccess(ctx: WorkspaceContext, { minRole, action }: AccessOptions) {
  if (minRole && !hasMinRole(ctx.role, minRole)) throw new AccessError("FORBIDDEN");
  if (action && !can(ctx.role, action)) throw new AccessError("FORBIDDEN");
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

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

/** Error codes a Server Action may return; the UI translates them via `errors.*`. */
export class ActionError extends Error {
  constructor(public readonly code: string) {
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
    if (error instanceof AccessError || error instanceof ActionError) {
      return { ok: false, error: error.code };
    }
    console.error("Workspace action failed", error);
    return { ok: false, error: "generic" };
  }
}
