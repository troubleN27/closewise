import { getTranslations } from "next-intl/server";
import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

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
    <figure aria-label={t("label")} className="grid grid-cols-3 gap-2 md:grid-cols-6">
      {stages.map((stage, index) => (
        <div
          key={stage}
          className={cn(
            "flex min-w-0 flex-col gap-2 rounded-lg bg-muted/70 p-2",
            // On phones only the end of the pipeline fits: Proposal, Negotiation, Won.
            index < last - 1 && "hidden md:flex",
          )}
        >
          <StageHeader name={stage} sum={sums[index]} count={counts[index]} />
          {index === last ? (
            <DealCard
              title={t("deal")}
              amount={t("dealAmount")}
              className="motion-safe:animate-[cw-deal-leave_2.6s_ease-in-out_0.8s_both] motion-reduce:hidden"
            />
          ) : null}
          {Array.from({ length: index === last ? 1 : 2 }, (_, ghost) => (
            <GhostCard key={ghost} />
          ))}
        </div>
      ))}
      <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-success/10 p-2 ring-1 ring-success/25">
        <StageHeader name={t("won")} sum={t("wonSum")} count={t("wonCount")} won />
        <DealCard
          title={t("deal")}
          amount={t("dealAmount")}
          won
          className="motion-safe:animate-[cw-deal-arrive_2.6s_ease-in-out_0.8s_both]"
        />
      </div>
    </figure>
  );
}

function StageHeader({ name, sum, count, won = false }: { name: string; sum: string; count: string; won?: boolean }) {
  return (
    <div className="min-w-0 px-1 pt-1">
      <p className={cn("truncate text-xs font-semibold", won && "text-success")}>{name}</p>
      <p className="mt-0.5 truncate text-[0.7rem] font-medium tabular-nums">{sum}</p>
      <p className="truncate text-[0.7rem] text-muted-foreground">{count}</p>
    </div>
  );
}

/** Another deal on the board, drawn as text lines so the eye stays on the moving one. */
function GhostCard() {
  return (
    <div aria-hidden className="grid h-[4.25rem] content-start gap-1.5 rounded-md border bg-card/70 p-2">
      <span className="h-1.5 w-4/5 rounded-full bg-foreground/10" />
      <span className="h-1.5 w-1/2 rounded-full bg-foreground/10" />
      <span className="mt-1.5 h-1.5 w-2/5 rounded-full bg-foreground/15" />
    </div>
  );
}

function DealCard({ title, amount, won = false, className }: { title: string; amount: string; won?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        "h-[4.25rem] overflow-hidden rounded-md border bg-card p-2 shadow-sm",
        won && "border-success/40",
        className,
      )}
    >
      <p className="line-clamp-2 text-[0.7rem] leading-snug font-medium">{title}</p>
      <p className="mt-1 flex items-center gap-1 text-[0.7rem] font-semibold tabular-nums">
        {won ? <CheckIcon aria-hidden className="size-3 text-success" /> : null}
        {amount}
      </p>
    </div>
  );
}
