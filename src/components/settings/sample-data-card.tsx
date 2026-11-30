"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/crm/confirm-dialog";
import { useActionError } from "@/components/billing/upgrade-dialog";
import { removeSampleData } from "@/server/sample-actions";

/** "Delete sample data" (SPEC §5): shown while the workspace still has sample records. */
export function SampleDataCard({ slug }: { slug: string }) {
  const t = useTranslations("app.settings.samples");
  const router = useRouter();
  const showError = useActionError();
  const [open, setOpen] = useState(false);

  async function onConfirm() {
    const result = await removeSampleData(slug);
    if (!result.ok) {
      showError(result);
      return false;
    }
    toast.success(t("deleted"));
    router.refresh();
    return true;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("text")}</CardDescription>
      </CardHeader>
      <CardFooter className="justify-end">
        <Button variant="outline" onClick={() => setOpen(true)}>
          {t("button")}
        </Button>
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title={t("confirmTitle")}
          description={t("confirmText")}
          confirmLabel={t("button")}
          onConfirm={onConfirm}
        />
      </CardFooter>
    </Card>
  );
}
