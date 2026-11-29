"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import type { ActionResult } from "@/lib/access";
import { profileSchema } from "@/lib/validations/settings";
import { getSession } from "@/server/session";

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "UNAUTHORIZED" };

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "VALIDATION" };

  try {
    await auth.api.updateUser({ headers: await headers(), body: parsed.data });
  } catch (error) {
    console.error("updateProfile failed", error);
    return { ok: false, error: "generic" };
  }
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, data: undefined };
}
