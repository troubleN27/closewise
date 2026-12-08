import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { InvitationsCard } from "@/components/settings/invitations-card";
import { MembersPanel } from "@/components/settings/members-panel";
import { can, requireWorkspacePage } from "@/lib/access";
import { listMembers, listPendingInvitations } from "@/server/members";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/app/[workspace]/settings/members">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.settings.tabs" });
  return { title: t("members") };
}

export default async function MembersPage({ params }: PageProps<"/[locale]/app/[workspace]/settings/members">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  const canManage = can(ctx.role, "members.manage");

  const [members, invitations] = await Promise.all([
    listMembers(ctx),
    canManage ? listPendingInvitations(ctx) : Promise.resolve([]),
  ]);

  return (
    <>
      <MembersPanel
        slug={ctx.slug}
        workspaceName={ctx.name}
        members={members}
        currentUserId={ctx.userId}
        actorRole={ctx.role}
        guest={ctx.isGuest}
      />
      {canManage ? <InvitationsCard slug={ctx.slug} invitations={invitations} guest={ctx.isGuest} /> : null}
    </>
  );
}
