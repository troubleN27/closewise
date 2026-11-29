"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";
import { useAuthErrorMessage } from "@/lib/auth-errors";

export function InvitationActions({
  invitationId,
  workspaceSlug,
  workspaceName,
}: {
  invitationId: string;
  workspaceSlug: string;
  workspaceName: string;
}) {
  const t = useTranslations("invitation");
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();
  const [pending, setPending] = useState<"accept" | "decline" | null>(null);

  async function accept() {
    setPending("accept");
    const { error } = await authClient.organization.acceptInvitation({ invitationId });
    if (error) {
      setPending(null);
      toast.error(errorMessage(error));
      return;
    }
    toast.success(t("accepted", { workspace: workspaceName }));
    router.push(`/${locale}/app/${workspaceSlug}/dashboard`);
    router.refresh();
  }

  async function decline() {
    setPending("decline");
    const { error } = await authClient.organization.rejectInvitation({ invitationId });
    if (error) {
      setPending(null);
      toast.error(errorMessage(error));
      return;
    }
    toast.success(t("declined"));
    router.push(`/${locale}/app`);
    router.refresh();
  }

  return (
    <div className="grid gap-3">
      <Button className="w-full" onClick={accept} disabled={pending !== null}>
        {pending === "accept" ? <Spinner /> : null}
        {t("accept")}
      </Button>
      <Button className="w-full" variant="ghost" onClick={decline} disabled={pending !== null}>
        {pending === "decline" ? <Spinner /> : null}
        {t("decline")}
      </Button>
    </div>
  );
}

export function SwitchAccountButton({ next, label }: { next: string; label: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    await authClient.signOut();
    router.push(`/${locale}/sign-in?next=${encodeURIComponent(next)}`);
    router.refresh();
  }

  return (
    <Button className="w-full" variant="outline" onClick={onClick} disabled={pending}>
      {pending ? <Spinner /> : null}
      {label}
    </Button>
  );
}
