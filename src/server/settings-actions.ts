"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { organization } from "@/db/schema";
import { ActionError, assertNotGuest, workspaceAction } from "@/lib/access";
import { deleteWorkspaceSchema, workspaceSettingsSchema } from "@/lib/validations/settings";

export async function updateWorkspace(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "workspace.settings" }, async (ctx) => {
    const parsed = workspaceSettingsSchema.safeParse(input);
    if (!parsed.success) throw new ActionError("VALIDATION");

    // The slug stays the same: changing it would break shared links.
    await db
      .update(organization)
      .set({ name: parsed.data.name, currency: parsed.data.currency, logo: parsed.data.logo })
      .where(eq(organization.id, ctx.organizationId));
    revalidatePath("/[locale]/app/[workspace]", "layout");
  });
}

/** Owner only; the workspace name must be typed to confirm. All CRM data cascades. */
export async function deleteWorkspace(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "workspace.delete" }, async (ctx) => {
    assertNotGuest(ctx);
    const parsed = deleteWorkspaceSchema.safeParse(input);
    if (!parsed.success || parsed.data.confirmName !== ctx.name.trim()) {
      throw new ActionError("CONFIRM_NAME_MISMATCH");
    }
    await db.delete(organization).where(eq(organization.id, ctx.organizationId));
  });
}
