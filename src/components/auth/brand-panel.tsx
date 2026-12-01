import { getLocale, getTranslations } from "next-intl/server";
import { Scene } from "@/components/marketing/scene";
import { Reveal } from "@/components/motion/reveal";
import { toLocale } from "@/i18n/routing";

/**
 * Right half of the sign-in / sign-up screens on wide displays: the product promise over the
 * brand haze and the staged "Won" scene — the deal at the end of its journey.
 */
export async function BrandPanel() {
  const [t, locale] = await Promise.all([getTranslations("marketing.hero"), getLocale()]);
  return (
    <aside className="relative isolate hidden overflow-hidden rounded-[28px] bg-surface ring-1 ring-white/[0.07] lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div aria-hidden className="glow-top pointer-events-none absolute inset-0 -z-10" style={{ backgroundSize: "100% 100%" }} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 [background-image:linear-gradient(rgb(255_255_255/3%)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/3%)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:linear-gradient(180deg,black,transparent_85%)]"
      />
      <Reveal className="max-w-md">
        <p className="text-[2.5rem] leading-[1.05] font-bold tracking-[-0.035em] text-balance">{t("title")}</p>
        <p className="mt-5 text-base leading-relaxed text-muted-foreground">{t("subtitle")}</p>
      </Reveal>
      <Reveal delay={0.25} y={30} className="-mx-12 -mb-12 mt-6">
        {/* "lighten" drops the scene's black backdrop so the panel's haze shows through. */}
        <Scene locale={toLocale(locale)} name="won" alt="" sizes="(min-width: 1024px) 50vw, 1px" className="mx-auto max-h-[38rem] w-auto mix-blend-lighten" />
      </Reveal>
    </aside>
  );
}
