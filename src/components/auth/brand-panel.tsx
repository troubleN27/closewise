import { getTranslations } from "next-intl/server";
import { Reveal } from "@/components/motion/reveal";

/** Heights of the decorative columns (a stylised pipeline, not data). */
const COLUMNS = [38, 62, 54, 88, 70];

/** Neon tones of the columns; the tallest one (index 3) is lit with the brand gradient. */
const COLUMN_FILLS = [
  "linear-gradient(180deg, color-mix(in oklab, var(--neon-lime) 85%, transparent), color-mix(in oklab, var(--neon-lime) 18%, transparent))",
  "linear-gradient(180deg, color-mix(in oklab, var(--neon-violet) 90%, transparent), color-mix(in oklab, var(--neon-violet) 20%, transparent))",
  "linear-gradient(180deg, color-mix(in oklab, var(--neon-pink) 88%, transparent), color-mix(in oklab, var(--neon-pink) 20%, transparent))",
  undefined,
  "linear-gradient(180deg, #1e8a80, #0f3433)",
];

/**
 * Right half of the sign-in / sign-up screens on wide displays: the product promise over the
 * brand haze with a stylised pipeline chart. Purely decorative apart from the text.
 */
export async function BrandPanel() {
  const t = await getTranslations("marketing.hero");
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
      <div aria-hidden className="grid grid-cols-5 items-end gap-4">
        {COLUMNS.map((height, index) => (
          <div key={index} className="flex h-56 items-end">
            <div
              className={
                index === 3
                  ? "brand-fill w-full origin-bottom animate-[cw-grow-y_1s_cubic-bezier(0.22,1,0.36,1)_both] rounded-t-[14px] rounded-b-[5px] shadow-[0_0_40px_-8px_rgb(0_201_255/70%)]"
                  : "w-full origin-bottom animate-[cw-grow-y_1s_cubic-bezier(0.22,1,0.36,1)_both] rounded-t-[14px] rounded-b-[5px]"
              }
              style={{
                height: `${height}%`,
                animationDelay: `${200 + index * 90}ms`,
                background: index === 3 ? undefined : COLUMN_FILLS[index],
              }}
            />
          </div>
        ))}
      </div>
    </aside>
  );
}
