"use server";

import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { createWorkspaceSchema, type CreateWorkspaceInput } from "@/lib/validations/workspace";
import { generateUniqueSlug } from "@/server/workspaces";

type CreateWorkspaceResult =
  | { ok: true; id: string; slug: string; name: string }
  | { ok: false; error: string };

export async function createWorkspace(input: CreateWorkspaceInput): Promise<CreateWorkspaceResult> {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return { ok: false, error: "UNAUTHORIZED" };

  const parsed = createWorkspaceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "VALIDATION" };

  try {
    const slug = await generateUniqueSlug(parsed.data.name);
    const created = await auth.api.createOrganization({
      headers: requestHeaders,
      body: { name: parsed.data.name, slug, currency: parsed.data.currency },
    });
    if (!created) return { ok: false, error: "generic" };
    return { ok: true, id: created.id, slug: created.slug, name: created.name };
  } catch (error) {
    if (error instanceof APIError) {
      return { ok: false, error: String(error.body?.code ?? "generic") };
    }
    console.error("createWorkspace failed", error);
    return { ok: false, error: "generic" };
  }
}
