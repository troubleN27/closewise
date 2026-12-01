import { getTranslations } from "next-intl/server";
import { CheckIcon } from "lucide-react";
import { DealHandoff } from "@/components/marketing/deal-handoff";
import { cn } from "@/lib/utils";
import { TONE_SOLID, toneAt } from "@/lib/neon";

/**
 * The hero's signature moment: the default pipeline as a strip of stages, where one deal
 * leaves "Negotiation" and lands in "Won" once on load (static with reduced motion).
 */
export async function PipelineStrip() {
  const t = await getTranslations("marketing.hero.board");
  const stages = t.raw("stages") as string[];
  const sums = t.raw("sums") as string[];
  const counts = t.raw("counts") as string[];
  const last = stages.length - 1;

  return (
    <figure aria-label={t("label")}>
      <DealHandoff className="grid grid-cols-3 gap-2.5 md:grid-cols-6">
        {stages.map((stage, index) => (
          <div
            key={stage}
            className={cn(
              "flex min-w-0 flex-col gap-2 rounded-2xl bg-surface/90 p-2.5 ring-1 ring-white/[0.07]",
              // On phones only the end of the pipeline fits: Proposal, Negotiation, Won.
              index < last - 1 && "hidden md:flex",
            )}
          >
            <StageHeader name={stage} sum={sums[index]} count={counts[index]} progress={(index + 1) / (stages.length + 1)} tone={TONE_SOLID[toneAt(index)]} />
            {index === last ? <DealCard title={t("deal")} amount={t("dealAmount")} leave /> : null}
            {Array.from({ length: index === last ? 1 : 2 }, (_, ghost) => (
              <GhostCard key={ghost} />
            ))}
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-2 rounded-2xl bg-success/[0.06] p-2.5 ring-1 ring-success/25">
          <StageHeader name={t("won")} sum={t("wonSum")} count={t("wonCount")} won progress={1} />
          <DealCard title={t("deal")} amount={t("dealAmount")} won />
        </div>
      </DealHandoff>
    </figure>
  );
}

function StageHeader({
  name,
  sum,
  count,
  progress,
  tone,
  won = false,
}: {
  name: string;
  sum: string;
  count: string;
  progress: number;
  tone?: string;
  won?: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-1.5 px-1 pt-1">
      <span aria-hidden className="h-0.5 overflow-hidden rounded-full bg-white/[0.06]">
        <span className={cn("block h-full", won ? "bg-success" : (tone ?? "brand-fill"))} style={{ width: `${progress * 100}%` }} />
      </span>
      <p className={cn("truncate text-xs font-bold", won && "text-success")}>{name}</p>
      <div className="flex items-baseline justify-between gap-1">
        <p className="truncate text-[0.7rem] font-semibold tabular-nums">{sum}</p>
        <p className="shrink-0 truncate text-[0.65rem] text-muted-foreground">{count}</p>
      </div>
    </div>
  );
}

/** Another deal on the board, drawn as text lines so the eye stays on the moving one. */
function GhostCard() {
  return (
    <div aria-hidden className="grid h-[4.25rem] content-start gap-1.5 rounded-xl bg-surface-2 p-2.5 ring-1 ring-white/[0.05]">
      <span className="h-1.5 w-4/5 rounded-full bg-white/[0.08]" />
      <span className="h-1.5 w-1/2 rounded-full bg-white/[0.08]" />
      <span className="mt-1.5 h-1.5 w-2/5 rounded-full bg-white/[0.13]" />
    </div>
  );
}

function DealCard({ title, amount, won = false, leave = false }: { title: string; amount: string; won?: boolean; leave?: boolean }) {
  return (
    <div
      data-leave={leave ? "" : undefined}
      data-arrive={won ? "" : undefined}
      className={cn(
        "h-[4.25rem] overflow-hidden rounded-xl bg-surface-3 p-2.5 ring-1 ring-white/10",
        won && "ring-success/40",
      )}
    >
      <p className="line-clamp-2 text-[0.7rem] leading-snug font-medium">{title}</p>
      <p className="mt-1 flex items-center gap-1 text-[0.7rem] font-bold tabular-nums">
        {won ? <CheckIcon aria-hidden className="size-3 text-success" /> : null}
        {amount}
      </p>
    </div>
  );
}
