import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Reveal } from "@/components/motion/reveal";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { requireSession } from "@/server/session";
import { listUserWorkspaces } from "@/server/workspaces";

export async function generateMetadata({ params }: PageProps<"/[locale]/onboarding">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "onboarding" });
  return { title: t("title") };
}

export default async function OnboardingPage({ params, searchParams }: PageProps<"/[locale]/onboarding">) {
  const locale = toLocale((await params).locale);
  setRequestLocale(locale);
  const session = await requireSession(locale, `/${locale}/onboarding`);
  const { new: isNew } = await searchParams;

  const workspaces = await listUserWorkspaces(session.user.id);
  // Guests cannot create workspaces (guest access SPEC §3): back to their own one.
  const guest = Boolean((session.user as { isAnonymous?: boolean | null }).isAnonymous);
  if (guest) redirect(workspaces[0] ? `/${locale}/app/${workspaces[0].slug}/dashboard` : `/${locale}`);
  const creatingAnother = isNew !== undefined;
  if (workspaces.length > 0 && !creatingAnother) {
    redirect(`/${locale}/app/${workspaces[0].slug}/dashboard`);
  }

  const t = await getTranslations("onboarding");
  return (
    <div className="relative isolate flex min-h-svh flex-col bg-background">
      <div aria-hidden className="glow-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem]" />
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <Link href={workspaces[0] ? `/app/${workspaces[0].slug}/dashboard` : "/"}>
          <Logo />
        </Link>
        <LocaleSwitcher persist />
      </header>
      <main className="flex flex-1 justify-center px-4 pt-4 pb-16 sm:pt-12">
        <Reveal className="w-full max-w-xl">
          <h1 className="text-[2rem] leading-tight font-bold tracking-[-0.03em]">
            {creatingAnother ? t("titleNew") : t("title")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("subtitle")}</p>
          <OnboardingWizard appUrl={process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"} />
        </Reveal>
      </main>
    </div>
  );
}
