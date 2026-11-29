import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";
import { InvitationActions, SwitchAccountButton } from "@/components/auth/invitation-actions";
import { getInvitationDetails } from "@/server/members";
import { getSession } from "@/server/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: PageProps<"/[locale]/accept-invitation/[id]">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "invitation" });
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function AcceptInvitationPage({ params }: PageProps<"/[locale]/accept-invitation/[id]">) {
  const { locale: rawLocale, id } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);

  const [t, tRoles, session] = await Promise.all([
    getTranslations("invitation"),
    getTranslations("app.roles"),
    getSession(),
  ]);
  const invitation = UUID.test(id) ? await getInvitationDetails(id) : null;

  const state = invitation?.state ?? "invalid";

  if (!invitation || state !== "active") {
    const key = state === "active" ? "invalid" : state;
    return (
      <AuthCard title={t(`${key}.title`)} description={t(`${key}.text`)}>
        <Button asChild className="w-full" variant="outline">
          <Link href={session ? "/app" : "/sign-in"}>{session ? t("toApp") : t("signIn")}</Link>
        </Button>
      </AuthCard>
    );
  }

  const here = `/${locale}/accept-invitation/${invitation.id}`;
  const description = t("text", {
    inviter: invitation.inviterName,
    workspace: invitation.workspaceName,
    role: tRoles(invitation.role),
  });
  const title = t("title", { workspace: invitation.workspaceName });

  if (!session) {
    return (
      <AuthCard title={title} description={description}>
        <div className="grid gap-3">
          <p className="text-sm font-medium">{t("forEmail", { email: invitation.email })}</p>
          <p className="text-sm text-muted-foreground">{t("guestHint")}</p>
          <Button asChild className="w-full">
            <Link href={{ pathname: "/sign-up", query: { next: here, email: invitation.email } }}>{t("signUp")}</Link>
          </Button>
          <Button asChild className="w-full" variant="outline">
            <Link href={{ pathname: "/sign-in", query: { next: here } }}>{t("signIn")}</Link>
          </Button>
        </div>
      </AuthCard>
    );
  }

  if (session.user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    return (
      <AuthCard title={title} description={description}>
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">
            {t("wrongAccount", { email: invitation.email, current: session.user.email })}
          </p>
          <SwitchAccountButton next={here} label={t("switchAccount")} />
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={title} description={description}>
      <InvitationActions
        invitationId={invitation.id}
        workspaceSlug={invitation.workspaceSlug}
        workspaceName={invitation.workspaceName}
      />
    </AuthCard>
  );
}
