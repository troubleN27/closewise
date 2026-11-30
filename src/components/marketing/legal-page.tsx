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
      <h1 className="text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-5xl">{t("title")}</h1>
      <p className="mt-4 text-sm text-muted-foreground">
        {tLegal("updated", { date: format.dateTime(LEGAL_UPDATED_AT, { dateStyle: "long", timeZone: "UTC" }) })}
      </p>
      <p className="mt-8 text-lg leading-relaxed">{t("intro")}</p>
      {sections.map((section, index) => (
        <section key={section.title} className="mt-10">
          <h2 className="text-xl font-semibold">
            {index + 1}. {section.title}
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">{section.body}</p>
        </section>
      ))}
    </article>
  );
}
