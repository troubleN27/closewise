import { getTranslations, setRequestLocale } from "next-intl/server";
import type { LucideIcon } from "lucide-react";
import { toLocale } from "@/i18n/routing";
import { PageHeader } from "@/components/app/page-header";

type Section = "deals" | "contacts" | "companies" | "tasks";

/** Empty state for a workspace section, shown until the section has its own content. */
export async function SectionEmptyPage({
  locale,
  section,
  icon: Icon,
}: {
  locale: string;
  section: Section;
  icon: LucideIcon;
}) {
  setRequestLocale(toLocale(locale));
  const [tNav, tEmpty] = await Promise.all([getTranslations("app.nav"), getTranslations("app.empty")]);

  return (
    <>
      <PageHeader title={tNav(section)} />
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="flex max-w-sm flex-col items-center text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Icon className="size-6" aria-hidden />
          </span>
          <h2 className="mt-4 text-lg font-semibold">{tEmpty(`${section}.title`)}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{tEmpty(`${section}.text`)}</p>
        </div>
      </div>
    </>
  );
}
