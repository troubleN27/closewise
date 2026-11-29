import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { requireSession } from "@/server/session";
import { listUserWorkspaces } from "@/server/workspaces";

/** Entry point after sign-in: opens the active workspace or starts onboarding. */
export default async function AppIndexPage({ params }: PageProps<"/[locale]/app">) {
  const locale = toLocale((await params).locale);
  setRequestLocale(locale);
  const session = await requireSession(locale, `/${locale}/app`);
  const workspaces = await listUserWorkspaces(session.user.id);

  if (workspaces.length === 0) redirect(`/${locale}/onboarding`);

  const active =
    workspaces.find((workspace) => workspace.id === session.session.activeOrganizationId) ?? workspaces[0];
  redirect(`/${locale}/app/${active.slug}/dashboard`);
}
