import { Skeleton } from "@/components/ui/skeleton";

/** Inside the settings layout: its header and tabs stay, only the tab content is loading. */
export default function SettingsLoading() {
  return (
    <div aria-busy className="grid gap-6">
      <Skeleton className="h-72" />
      <Skeleton className="h-36" />
    </div>
  );
}
