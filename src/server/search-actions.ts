"use server";

import { workspaceAction } from "@/lib/access";
import { searchWorkspace } from "@/server/search";

/** Command palette search (Ctrl/⌘+K) within the current workspace. */
export async function search(slug: string, query: unknown) {
  return workspaceAction(slug, { action: "record.view" }, async (ctx) =>
    searchWorkspace(ctx, typeof query === "string" ? query : ""),
  );
}
