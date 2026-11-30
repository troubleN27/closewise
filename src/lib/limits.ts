import "server-only";
import { and, count, eq, gt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { contacts, deals, invitation, member, pipelines, subscriptions } from "@/db/schema";
import { ActionError } from "@/lib/access";
import {
  effectivePlan,
  isPipelineLocked,
  isSeatReadOnly,
  PLANS,
  type LimitKind,
  type PlanId,
  type PlanLimits,
} from "@/lib/plans";
import { getSeatIndex } from "@/server/workspaces";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = typeof db | Tx;

/** What a limit check needs: the workspace and its effective plan's limits. */
export type LimitScope = { organizationId: string; plan: PlanId; limits: PlanLimits };

export type Usage = Record<LimitKind, number>;

/** Effective plan and limits of a workspace outside a request context (auth hooks, webhooks). */
export async function getLimitScope(organizationId: string, executor: Executor = db): Promise<LimitScope> {
  const [sub] = await executor
    .select({ status: subscriptions.status, pastDueSince: subscriptions.pastDueSince })
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);
  const plan = effectivePlan(sub ?? null);
  return { organizationId, plan, limits: PLANS[plan] };
}

/**
 * Counter for one limit (SPEC §7.3): sample records are not counted; seats include
 * pending, unexpired invitations.
 */
export async function countUsage(organizationId: string, kind: LimitKind, executor: Executor = db): Promise<number> {
  const value = async (query: Promise<{ value: number }[]>) => (await query)[0]?.value ?? 0;
  switch (kind) {
    case "members": {
      const [members, invitations] = await Promise.all([
        value(executor.select({ value: count() }).from(member).where(eq(member.organizationId, organizationId))),
        value(
          executor
            .select({ value: count() })
            .from(invitation)
            .where(
              and(
                eq(invitation.organizationId, organizationId),
                eq(invitation.status, "pending"),
                gt(invitation.expiresAt, new Date()),
              ),
            ),
        ),
      ]);
      return members + invitations;
    }
    case "contacts":
      return value(
        executor
          .select({ value: count() })
          .from(contacts)
          .where(and(eq(contacts.organizationId, organizationId), eq(contacts.isSample, false))),
      );
    case "pipelines":
      return value(
        executor.select({ value: count() }).from(pipelines).where(eq(pipelines.organizationId, organizationId)),
      );
    case "openDeals":
      return value(
        executor
          .select({ value: count() })
          .from(deals)
          .where(and(eq(deals.organizationId, organizationId), eq(deals.status, "open"), eq(deals.isSample, false))),
      );
  }
}

export async function getUsage(organizationId: string): Promise<Usage> {
  const [members, contactsCount, pipelinesCount, openDeals] = await Promise.all([
    countUsage(organizationId, "members"),
    countUsage(organizationId, "contacts"),
    countUsage(organizationId, "pipelines"),
    countUsage(organizationId, "openDeals"),
  ]);
  return { members, contacts: contactsCount, pipelines: pipelinesCount, openDeals };
}

/** Whether `add` more objects of `kind` fit into the plan's limit. */
export function fitsLimit(limit: number, used: number, add = 1): boolean {
  return used + add <= limit;
}

/** Throws LIMIT_REACHED (with the limit kind) if creating `add` objects would exceed the plan. */
export async function assertLimit(scope: LimitScope, kind: LimitKind, add = 1, executor: Executor = db) {
  const limit = scope.limits[kind];
  if (!Number.isFinite(limit) || add <= 0) return;
  const used = await countUsage(scope.organizationId, kind, executor);
  if (!fitsLimit(limit, used, add)) throw new ActionError("LIMIT_REACHED", { limit: kind });
}

/**
 * Seat check for Better Auth's invitation flow (it bypasses Server Actions). A re-invite of the
 * same email replaces its pending invitation, so that one is not counted twice.
 */
export async function assertSeatForInvitation(organizationId: string, email: string) {
  const scope = await getLimitScope(organizationId);
  if (!Number.isFinite(scope.limits.members)) return;
  const [members, others] = await Promise.all([
    db.select({ value: count() }).from(member).where(eq(member.organizationId, organizationId)),
    db
      .select({ value: count() })
      .from(invitation)
      .where(
        and(
          eq(invitation.organizationId, organizationId),
          eq(invitation.status, "pending"),
          gt(invitation.expiresAt, new Date()),
          ne(sql`lower(${invitation.email})`, email.toLowerCase()),
        ),
      ),
  ]);
  const used = (members[0]?.value ?? 0) + (others[0]?.value ?? 0);
  if (!fitsLimit(scope.limits.members, used)) throw new ActionError("LIMIT_REACHED", { limit: "members" });
}

/** Accepting turns an invitation into a member: refused when the workspace has no free seat. */
export async function assertSeatForMember(organizationId: string) {
  const scope = await getLimitScope(organizationId);
  if (!Number.isFinite(scope.limits.members)) return;
  const [row] = await db.select({ value: count() }).from(member).where(eq(member.organizationId, organizationId));
  if (!fitsLimit(scope.limits.members, row?.value ?? 0)) throw new ActionError("LIMIT_REACHED", { limit: "members" });
}

/** Whether a workspace member is in read-only mode (outside a request context). */
export async function isMemberReadOnly(organizationId: string, userId: string): Promise<boolean> {
  const scope = await getLimitScope(organizationId);
  if (!Number.isFinite(scope.limits.members)) return false;
  const [row] = await db
    .select({ id: member.id, role: member.role, createdAt: member.createdAt })
    .from(member)
    .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)))
    .limit(1);
  if (!row || row.role === "owner") return false;
  return isSeatReadOnly(scope.limits.members, await getSeatIndex(organizationId, row.id, row.createdAt));
}

/** Refuses changes inside a pipeline that is view-only on Free (SPEC §7.3). */
export async function assertPipelineWritable(scope: LimitScope, pipelineId: string, executor: Executor = db) {
  if (scope.plan !== "free") return;
  const [row] = await executor
    .select({ isDefault: pipelines.isDefault })
    .from(pipelines)
    .where(and(eq(pipelines.organizationId, scope.organizationId), eq(pipelines.id, pipelineId)))
    .limit(1);
  if (row && isPipelineLocked(scope.plan, row)) throw new ActionError("PIPELINE_LOCKED");
}
