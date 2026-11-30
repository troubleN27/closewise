"use client";

import { useParams } from "next/navigation";
import { ErrorState } from "@/components/error-state";

/** Errors inside a workspace keep the sidebar; the way out leads to its dashboard. */
export default function WorkspaceError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const { workspace } = useParams<{ workspace: string }>();
  return <ErrorState error={error} retry={retry} homeHref={`/app/${workspace}/dashboard`} />;
}
