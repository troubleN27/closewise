"use client";

import { GuestLocked } from "@/components/app/guest-locked";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { deleteWorkspace } from "@/server/settings-actions";

export function DeleteWorkspaceCard({ slug, name, guest = false }: { slug: string; name: string; guest?: boolean }) {
  const t = useTranslations("app.settings.danger");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();
  const [confirmName, setConfirmName] = useState("");
  const [pending, setPending] = useState(false);

  async function onDelete(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    const result = await deleteWorkspace(slug, { confirmName });
    if (!result.ok) {
      setPending(false);
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    toast.success(t("deleted"));
    router.replace(`/${locale}/app`);
    router.refresh();
  }

  return (
    <Card className="ring-destructive/25 [background-image:linear-gradient(160deg,rgb(255_59_48/6%),transparent_45%)]">
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("text")}</CardDescription>
      </CardHeader>
      <CardFooter className="justify-end">
        {guest ? (
          <GuestLocked>
            <Button variant="destructive" disabled>
              {t("button")}
            </Button>
          </GuestLocked>
        ) : (
        <AlertDialog onOpenChange={(open) => !open && setConfirmName("")}>
          <AlertDialogTrigger asChild>
            <Button variant="destructive">{t("button")}</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <form onSubmit={onDelete} className="grid gap-4">
              <AlertDialogHeader>
                <AlertDialogTitle>{t("dialogTitle", { name })}</AlertDialogTitle>
                <AlertDialogDescription>{t("dialogText")}</AlertDialogDescription>
              </AlertDialogHeader>
              <Field>
                <FieldLabel htmlFor="confirm-workspace-name">{t("confirmLabel")}</FieldLabel>
                <Input
                  id="confirm-workspace-name"
                  autoComplete="off"
                  placeholder={name}
                  value={confirmName}
                  onChange={(event) => setConfirmName(event.target.value)}
                />
              </Field>
              <AlertDialogFooter>
                <AlertDialogCancel type="button" disabled={pending}>
                  {tCommon("cancel")}
                </AlertDialogCancel>
                <Button type="submit" variant="destructive" disabled={pending || confirmName.trim() !== name.trim()}>
                  {pending ? <Spinner /> : null}
                  {t("confirm")}
                </Button>
              </AlertDialogFooter>
            </form>
          </AlertDialogContent>
        </AlertDialog>
        )}
      </CardFooter>
    </Card>
  );
}
