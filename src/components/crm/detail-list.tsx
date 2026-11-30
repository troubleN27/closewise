import type { ReactNode } from "react";

/** Label / value pairs of a card's "Overview" tab. Empty values show a dash. */
export function DetailList({ items, empty }: { items: { label: string; value: ReactNode }[]; empty: string }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-[0.6875rem] font-medium tracking-[0.08em] text-muted-foreground uppercase">{item.label}</dt>
          <dd className="mt-1 text-sm break-words">
            {item.value === null || item.value === undefined || item.value === "" ? (
              <span className="text-muted-foreground">{empty}</span>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
