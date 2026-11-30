import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Centered empty state for a CRM section without data yet. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-6 py-16">
      <div className="flex max-w-sm flex-col items-center text-center">
        <span className="relative flex size-16 items-center justify-center rounded-2xl bg-surface-2 text-[#7ff3c9] shadow-[0_0_48px_-12px_rgb(0_201_255/60%)] ring-1 ring-white/10">
          <span aria-hidden className="brand-fill absolute inset-x-4 -top-px h-px opacity-80" />
          <Icon className="size-7" aria-hidden />
        </span>
        <h2 className="mt-5 text-xl font-bold tracking-[-0.02em]">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
    </div>
  );
}
