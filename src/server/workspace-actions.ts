"use server";

import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { createWorkspaceSchema, type CreateWorkspaceInput } from "@/lib/validations/workspace";
import { toLocale } from "@/i18n/routing";
import { seedSampleData } from "@/server/sample-data";
import { getSession } from "@/server/session";
import { generateUniqueSlug } from "@/server/workspaces";

type CreateWorkspaceResult =
  | { ok: true; id: string; slug: string; name: string; samplesFailed?: boolean }
  | { ok: false; error: string };

export async function createWorkspace(input: CreateWorkspaceInput): Promise<CreateWorkspaceResult> {
  const requestHeaders = await headers();
  const session = await getSession();
  if (!session) return { ok: false, error: "UNAUTHORIZED" };
  // Guests work only in their own guest workspace (guest access SPEC §3).
  if ((session.user as { isAnonymous?: boolean | null }).isAnonymous) return { ok: false, error: "GUEST_RESTRICTED" };

  const parsed = createWorkspaceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "VALIDATION" };

  try {
    const slug = await generateUniqueSlug(parsed.data.name);
    const created = await auth.api.createOrganization({
      headers: requestHeaders,
      body: { name: parsed.data.name, slug, currency: parsed.data.currency },
    });
    if (!created) return { ok: false, error: "generic" };

    // The workspace is usable without samples, so a failure here does not undo its creation.
    let samplesFailed = false;
    if (parsed.data.withSamples) {
      try {
        await seedSampleData({
          organizationId: created.id,
          userId: session.user.id,
          locale: toLocale((session.user as { locale?: string }).locale),
        });
      } catch (error) {
        console.error("seedSampleData failed", error);
        samplesFailed = true;
      }
    }
    return { ok: true, id: created.id, slug: created.slug, name: created.name, samplesFailed };
  } catch (error) {
    if (error instanceof APIError) {
      return { ok: false, error: String(error.body?.code ?? "generic") };
    }
    console.error("createWorkspace failed", error);
    return { ok: false, error: "generic" };
  }
}
