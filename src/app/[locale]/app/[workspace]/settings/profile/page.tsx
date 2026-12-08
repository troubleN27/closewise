import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { DeleteAccountCard, PasswordForm, ProfileForm } from "@/components/settings/profile-forms";
import { requireWorkspacePage } from "@/lib/access";
import { getProfileSecurity } from "@/server/profile";
import { requireSession } from "@/server/session";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/app/[workspace]/settings/profile">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.settings.tabs" });
  return { title: t("profile") };
}

export default async function ProfilePage({ params }: PageProps<"/[locale]/app/[workspace]/settings/profile">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  const session = await requireSession(locale);
  const security = await getProfileSecurity(ctx.userId);
  const guest = Boolean((session.user as { isAnonymous?: boolean | null }).isAnonymous);

  return (
    <>
      <ProfileForm
        user={{
          name: session.user.name,
          // A guest has a placeholder address; show «Guest access» instead of it.
          email: guest ? (await getTranslations("guest"))("account") : session.user.email,
          image: session.user.image ?? null,
        }}
      />
      <PasswordForm hasPassword={security.hasPassword} email={session.user.email} guest={guest} />
      <DeleteAccountCard hasPassword={security.hasPassword} sharedOwned={security.sharedOwned} guest={guest} />
    </>
  );
}
