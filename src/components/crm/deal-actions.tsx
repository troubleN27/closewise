"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CheckIcon, PencilIcon, PlusIcon, RotateCcwIcon, Trash2Icon, TrophyIcon, XCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/crm/confirm-dialog";
import { DealSheet, type DealDefaults, type EditableDeal } from "@/components/crm/deal-sheet";
import type { MemberOption } from "@/components/crm/owner-select";
import { useRouter } from "@/i18n/navigation";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { LOST_REASONS, type LostReason } from "@/lib/crm-constants";
import { deleteDeals, markDealLost, markDealWon, moveDeal, reopenDeal } from "@/server/deal-actions";
import type { PipelineWithStages } from "@/server/pipelines";

type Common = {
  slug: string;
  pipelines: PipelineWithStages[];
  members: MemberOption[];
  currentUserId: string;
  currency: string;
};

function useRun() {
  const errorMessage = useAuthErrorMessage();
  const router = useRouter();
  return async (action: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string) => {
    const result = await action();
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return false;
    }
    toast.success(success);
    router.refresh();
    return true;
  };
}

/** Header actions of the deal card: edit and delete (PRD §8.3). */
export function DealCardActions({ deal, canDelete, ...common }: Common & { deal: EditableDeal; canDelete: boolean }) {
  const t = useTranslations("app.deals");
  const tTable = useTranslations("app.table");
  const errorMessage = useAuthErrorMessage();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    const result = await deleteDeals(common.slug, [deal.id]);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return false;
    }
    toast.success(t("deletedOne"));
    router.replace(`/app/${common.slug}/deals`);
    return true;
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
        <PencilIcon aria-hidden />
        <span className="hidden sm:inline">{tTable("edit")}</span>
        <span className="sr-only sm:hidden">{tTable("edit")}</span>
      </Button>
      {canDelete ? (
        <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleting(true)}>
          <Trash2Icon aria-hidden />
          <span className="sr-only">{tTable("delete")}</span>
        </Button>
      ) : null}
      <DealSheet {...common} open={editing} onOpenChange={setEditing} deal={deal} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteOne.title", { title: deal.title })}
        description={t("deleteOne.text")}
        confirmLabel={tTable("delete")}
        onConfirm={remove}
      />
    </>
  );
}

/** Stage steps with moves, and Won / Lost / Reopen (PRD §8.3). */
export function DealStatusBar({
  slug,
  dealId,
  status,
  stageId,
  stages,
}: {
  slug: string;
  dealId: string;
  status: "open" | "won" | "lost";
  stageId: string;
  stages: { id: string; name: string; probability: number }[];
}) {
  const t = useTranslations("app.deals");
  const run = useRun();
  const [current, setCurrent] = useState(stageId);
  const [source, setSource] = useState(stageId);
  const [busy, setBusy] = useState(false);
  const [losing, setLosing] = useState(false);
  if (source !== stageId) {
    setSource(stageId);
    setCurrent(stageId);
  }
  const open = status === "open";
  const currentIndex = stages.findIndex((stage) => stage.id === current);

  async function moveTo(target: { id: string; name: string }) {
    if (!open || target.id === current || busy) return;
    const previous = current;
    setCurrent(target.id);
    setBusy(true);
    const done = await run(() => moveDeal(slug, { dealId, stageId: target.id }), t("stages.moved", { stage: target.name }));
    if (!done) setCurrent(previous);
    setBusy(false);
  }

  async function act(action: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string) {
    setBusy(true);
    await run(action, success);
    setBusy(false);
  }

  return (
    <div className="grid gap-3">
      <ol className="flex gap-1 overflow-x-auto pb-1" aria-label={t("stages.label")}>
        {stages.map((stage, index) => {
          const isCurrent = stage.id === current;
          const passed = index < currentIndex;
          return (
            <li key={stage.id} className="min-w-28 flex-1">
              <button
                type="button"
                onClick={() => moveTo(stage)}
                disabled={!open || busy}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={isCurrent ? `${stage.name} — ${t("stages.current")}` : t("stages.moveTo", { stage: stage.name })}
                className={cn(
                  "flex w-full items-center justify-center gap-1 truncate rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default",
                  isCurrent
                    ? "bg-primary text-primary-foreground"
                    : passed
                      ? "bg-primary/15 text-foreground"
                      : "bg-muted text-muted-foreground",
                  open && !isCurrent && "hover:bg-primary/25 hover:text-foreground",
                  !open && !isCurrent && "opacity-70",
                )}
              >
                {passed ? <CheckIcon className="size-3 shrink-0" aria-hidden /> : null}
                <span className="truncate">{stage.name}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        {open ? (
          <>
            <Button
              size="sm"
              className="bg-success text-white hover:bg-success/90"
              disabled={busy}
              onClick={() => act(() => markDealWon(slug, dealId), t("status.wonToast"))}
            >
              <TrophyIcon aria-hidden />
              {t("status.markWon")}
            </Button>
            <Button size="sm" variant="outline" className="text-destructive" disabled={busy} onClick={() => setLosing(true)}>
              <XCircleIcon aria-hidden />
              {t("status.markLost")}
            </Button>
          </>
        ) : (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act(() => reopenDeal(slug, dealId), t("status.reopenedToast"))}>
            <RotateCcwIcon aria-hidden />
            {t("status.reopen")}
          </Button>
        )}
      </div>
      <LostDialog
        open={losing}
        onOpenChange={setLosing}
        onConfirm={async (reason, comment) => {
          setBusy(true);
          const done = await run(() => markDealLost(slug, dealId, { reason, comment }), t("status.lostToast"));
          setBusy(false);
          return done;
        }}
      />
    </div>
  );
}

function LostDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason: LostReason, comment: string) => Promise<boolean>;
}) {
  const t = useTranslations("app.deals");
  const tReasons = useTranslations("app.deals.lostReasons");
  const tValidation = useTranslations("validation");
  const tCommon = useTranslations("common");
  const [reason, setReason] = useState<LostReason | "">("");
  const [comment, setComment] = useState("");
  const [missing, setMissing] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason) {
      setMissing(true);
      return;
    }
    setPending(true);
    const done = await onConfirm(reason, comment);
    setPending(false);
    if (done) {
      onOpenChange(false);
      setReason("");
      setComment("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>{t("status.lostTitle")}</DialogTitle>
            <DialogDescription>{t("status.lostText")}</DialogDescription>
          </DialogHeader>
          <Field data-invalid={missing || undefined}>
            <FieldLabel htmlFor="lost-reason">{t("fields.lostReason")}</FieldLabel>
            <Select
              value={reason}
              onValueChange={(value) => {
                setReason(value as LostReason);
                setMissing(false);
              }}
            >
              <SelectTrigger id="lost-reason" className="w-full" aria-invalid={missing || undefined}>
                <SelectValue placeholder={t("fields.lostReason")} />
              </SelectTrigger>
              <SelectContent>
                {LOST_REASONS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {tReasons(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {missing ? <FieldError>{tValidation("lostReasonRequired")}</FieldError> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="lost-comment">{t("fields.lostComment")}</FieldLabel>
            <Textarea id="lost-comment" value={comment} maxLength={1000} onChange={(event) => setComment(event.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? <Spinner /> : null}
              {t("status.confirmLost")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** "New deal" prefilled with a contact or company (their cards, "Deals" tab). */
export function AddDealButton({ defaults, ...common }: Common & { defaults: DealDefaults }) {
  const t = useTranslations("app.deals");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <PlusIcon aria-hidden />
        {t("new")}
      </Button>
      <DealSheet {...common} open={open} onOpenChange={setOpen} defaults={defaults} />
    </>
  );
}
