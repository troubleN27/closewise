import { TONE_TEXT, toneAt } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { LegalToc } from "@/components/marketing/legal-toc";
import { getFormatter, getTranslations } from "next-intl/server";

/** Date of the current version of the legal documents. */
export const LEGAL_UPDATED_AT = new Date("2026-11-30T00:00:00Z");

type Section = { title: string; body: string };

export async function LegalPage({ document }: { document: "terms" | "privacy" }) {
  const [t, tLegal, format] = await Promise.all([
    getTranslations(`legal.${document}`),
    getTranslations("legal"),
    getFormatter(),
  ]);
  const sections = t.raw("sections") as Section[];

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 pb-20 sm:px-6 sm:pt-20 lg:px-8">
      <header className="max-w-3xl">
        <h1 className="text-[2.5rem] leading-[1.02] font-bold tracking-[-0.045em] text-balance sm:text-6xl">{t("title")}</h1>
        <p className="mt-4 text-sm text-muted-foreground">
          {tLegal("updated", { date: format.dateTime(LEGAL_UPDATED_AT, { dateStyle: "long", timeZone: "UTC" }) })}
        </p>
      </header>
      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,17rem)_minmax(0,42rem)] lg:gap-16">
        <LegalToc titles={sections.map((section) => section.title)} label={tLegal("toc")} />
        <article>
      <p className="text-lg leading-relaxed">{t("intro")}</p>
      {sections.map((section, index) => (
        <section key={section.title} id={`section-${index + 1}`} className="mt-10 scroll-mt-28">
          <h2 className="flex items-baseline gap-3 text-xl font-bold tracking-[-0.02em]">
            <span className={cn("text-sm font-semibold tabular-nums", TONE_TEXT[toneAt(index)])}>{String(index + 1).padStart(2, "0")}</span>
            {section.title}
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">{section.body}</p>
        </section>
      ))}
        </article>
      </div>
    </div>
  );
}
