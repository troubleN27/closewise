"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { TagIcon, Trash2Icon, UserRoundCogIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/crm/confirm-dialog";
import { OwnerSelect, type MemberOption } from "@/components/crm/owner-select";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import type { ActionResult } from "@/lib/access";

type CountResult = Promise<ActionResult<{ count: number }>>;

type Props = {
  selectedIds: string[];
  onClear: () => void;
  members: MemberOption[];
  currentUserId: string;
  onAssign: (ownerId: string) => CountResult;
  onTag?: (tag: string) => CountResult;
  /** Omitted when the role may not delete. */
  onDelete?: () => CountResult;
  deleteTitle: string;
  deleteText: string;
};

/** Toolbar shown while rows are selected: change owner, add tag, delete (PRD §8.1). */
export function BulkActions({
  selectedIds,
  onClear,
  members,
  currentUserId,
  onAssign,
  onTag,
  onDelete,
  deleteTitle,
  deleteText,
}: Props) {
  const t = useTranslations("app.table");
  const errorMessage = useAuthErrorMessage();
  const [dialog, setDialog] = useState<"assign" | "tag" | "delete" | null>(null);

  async function run(action: () => CountResult, success: (count: number) => string) {
    const result = await action();
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return false;
    }
    toast.success(success(result.data.count));
    onClear();
    return true;
  }

  if (selectedIds.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-sm shadow-[0_0_0_1px_rgb(0_201_255/30%),0_14px_34px_-18px_rgb(0_201_255/60%)]" role="region" aria-label={t("actions")}>
      <span className="font-medium">{t("selected", { count: selectedIds.length })}</span>
      <div className="flex flex-wrap gap-1.5 sm:ml-2">
        <Button size="sm" variant="outline" onClick={() => setDialog("assign")}>
          <UserRoundCogIcon aria-hidden />
          {t("bulkAssign")}
        </Button>
        {onTag ? (
          <Button size="sm" variant="outline" onClick={() => setDialog("tag")}>
            <TagIcon aria-hidden />
            {t("bulkTag")}
          </Button>
        ) : null}
        {onDelete ? (
          <Button size="sm" variant="outline" className="text-destructive" onClick={() => setDialog("delete")}>
            <Trash2Icon aria-hidden />
            {t("bulkDelete")}
          </Button>
        ) : null}
      </div>
      <Button size="sm" variant="ghost" className="ml-auto" onClick={onClear}>
        <XIcon aria-hidden />
        {t("clearSelection")}
      </Button>

      <AssignDialog
        open={dialog === "assign"}
        onOpenChange={(open) => setDialog(open ? "assign" : null)}
        members={members}
        currentUserId={currentUserId}
        onSubmit={(ownerId) => run(() => onAssign(ownerId), (count) => t("assigned", { count }))}
      />
      {onTag ? (
        <TagDialog
          open={dialog === "tag"}
          onOpenChange={(open) => setDialog(open ? "tag" : null)}
          onSubmit={(tag) => run(() => onTag(tag), (count) => t("tagged", { count }))}
        />
      ) : null}
      {onDelete ? (
        <ConfirmDialog
          open={dialog === "delete"}
          onOpenChange={(open) => setDialog(open ? "delete" : null)}
          title={deleteTitle}
          description={deleteText}
          confirmLabel={t("delete")}
          onConfirm={() => run(onDelete, (count) => t("deleted", { count }))}
        />
      ) : null}
    </div>
  );
}

function AssignDialog({
  open,
  onOpenChange,
  members,
  currentUserId,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: MemberOption[];
  currentUserId: string;
  onSubmit: (ownerId: string) => Promise<boolean>;
}) {
  const t = useTranslations("app.table");
  const tCommon = useTranslations("common");
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ownerId) return;
    setPending(true);
    const done = await onSubmit(ownerId);
    setPending(false);
    if (done) {
      setOwnerId(null);
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{t("bulkAssign")}</DialogTitle>
            <DialogDescription className="sr-only">{t("ownerLabel")}</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="bulk-owner">{t("ownerLabel")}</FieldLabel>
            <OwnerSelect
              id="bulk-owner"
              members={members}
              currentUserId={currentUserId}
              value={ownerId}
              onChange={setOwnerId}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" disabled={pending || !ownerId}>
              {pending ? <Spinner /> : null}
              {t("apply")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TagDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (tag: string) => Promise<boolean>;
}) {
  const t = useTranslations("app.table");
  const tCommon = useTranslations("common");
  const [tag, setTag] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!tag.trim()) return;
    setPending(true);
    const done = await onSubmit(tag.trim());
    setPending(false);
    if (done) {
      setTag("");
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{t("bulkTag")}</DialogTitle>
            <DialogDescription className="sr-only">{t("tagLabel")}</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="bulk-tag">{t("tagLabel")}</FieldLabel>
            <Input id="bulk-tag" value={tag} maxLength={40} onChange={(event) => setTag(event.target.value)} autoFocus />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" disabled={pending || !tag.trim()}>
              {pending ? <Spinner /> : null}
              {t("apply")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
