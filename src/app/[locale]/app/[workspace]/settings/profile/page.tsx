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

  return (
    <>
      <ProfileForm
        user={{ name: session.user.name, email: session.user.email, image: session.user.image ?? null }}
      />
      <PasswordForm hasPassword={security.hasPassword} email={session.user.email} />
      <DeleteAccountCard hasPassword={security.hasPassword} sharedOwned={security.sharedOwned} />
    </>
  );
}
