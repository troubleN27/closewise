import { TONE_TEXT, toneAt } from "@/lib/tones";
import { cn } from "@/lib/utils";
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
    <article className="mx-auto max-w-2xl px-4 pt-12 pb-20 sm:px-6 sm:pt-20">
      <h1 className="text-[2.5rem] leading-[1.05] font-bold tracking-[-0.04em] text-balance sm:text-6xl">{t("title")}</h1>
      <p className="mt-4 text-sm text-muted-foreground">
        {tLegal("updated", { date: format.dateTime(LEGAL_UPDATED_AT, { dateStyle: "long", timeZone: "UTC" }) })}
      </p>
      <p className="mt-8 text-lg leading-relaxed">{t("intro")}</p>
      {sections.map((section, index) => (
        <section key={section.title} className="mt-10">
          <h2 className="flex items-baseline gap-3 text-xl font-bold tracking-[-0.02em]">
            <span className={cn("text-sm font-semibold tabular-nums", TONE_TEXT[toneAt(index)])}>{String(index + 1).padStart(2, "0")}</span>
            {section.title}
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">{section.body}</p>
        </section>
      ))}
    </article>
  );
}
