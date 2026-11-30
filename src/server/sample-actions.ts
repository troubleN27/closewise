"use server";

import { revalidatePath } from "next/cache";
import { workspaceAction } from "@/lib/access";
import { deleteSampleData } from "@/server/sample-data";

/** "Delete sample data" in workspace settings (admin+, SPEC §5). */
export async function removeSampleData(slug: string) {
  return workspaceAction(slug, { action: "workspace.settings" }, async (ctx) => {
    const count = await deleteSampleData(ctx.organizationId);
    revalidatePath("/[locale]/app/[workspace]", "layout");
    return { count };
  });
}
