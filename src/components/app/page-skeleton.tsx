import { Skeleton } from "@/components/ui/skeleton";

type Variant = "table" | "board" | "record" | "tasks";

/** Loading state of app pages (`loading.tsx`): the page header and the shape of its content. */
export function PageSkeleton({ variant }: { variant: Variant }) {
  return (
    <div aria-busy className="flex min-h-0 flex-1 flex-col">
      <div className="relative flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] px-4 md:h-[4.5rem] md:px-7">
        <div aria-hidden className="glow-top pointer-events-none absolute inset-0" />
        <Skeleton className="relative h-7 w-40" />
        <Skeleton className="relative ml-auto h-9 w-60 rounded-full" />
      </div>
      <div className="grid content-start gap-4 p-4 sm:p-6 md:px-7">{CONTENT[variant]}</div>
    </div>
  );
}

const rows = (count: number, className: string) =>
  Array.from({ length: count }, (_, index) => <Skeleton key={index} className={className} />);

const CONTENT: Record<Variant, React.ReactNode> = {
  table: (
    <>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-full sm:w-64" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid gap-2">{rows(8, "h-11")}</div>
    </>
  ),
  board: (
    <>
      <div className="flex gap-2">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-9 w-40" />
      </div>
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 5 }, (_, column) => (
          <div key={column} className="grid w-72 shrink-0 content-start gap-2">
            <Skeleton className="h-12" />
            {rows(3 - (column % 2), "h-24")}
          </div>
        ))}
      </div>
    </>
  ),
  record: (
    <>
      <Skeleton className="h-10 w-full max-w-md" />
      <Skeleton className="h-9 w-full max-w-lg" />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Skeleton className="h-72" />
        <Skeleton className="h-48" />
      </div>
    </>
  ),
  tasks: (
    <>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-9 w-32" />
      </div>
      {Array.from({ length: 3 }, (_, group) => (
        <div key={group} className="grid gap-2">
          <Skeleton className="h-5 w-28" />
          {rows(3, "h-14")}
        </div>
      ))}
    </>
  ),
};
