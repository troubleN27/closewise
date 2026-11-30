"use client";

import { useId, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { FormField } from "@/components/auth/form-field";
import { useRouter } from "@/i18n/navigation";
import { useActionError } from "@/components/billing/upgrade-dialog";
import type { ActionResult } from "@/lib/access";
import { isPipelineLocked, type PlanId } from "@/lib/plans";
import { pipelineNameSchema, stageSchema } from "@/lib/validations/deals";
import {
  createPipeline,
  createStage,
  deletePipeline,
  deleteStage,
  renamePipeline,
  reorderStages,
  updateStage,
} from "@/server/pipeline-actions";
import type { PipelineWithStages } from "@/server/pipelines";

type Stage = PipelineWithStages["stages"][number];

function useAction() {
  const showError = useActionError();
  const router = useRouter();
  return async <T,>(action: () => Promise<ActionResult<T>>, success: string) => {
    const result = await action();
    if (!result.ok) {
      showError(result);
      return false;
    }
    toast.success(success);
    router.refresh();
    return true;
  };
}

/** Pipeline and stage settings (SPEC §6.3, admins and the owner). */
export function PipelinesSettings({
  slug,
  pipelines,
  plan,
}: {
  slug: string;
  pipelines: PipelineWithStages[];
  plan: PlanId;
}) {
  const t = useTranslations("app.pipelines");
  const locale = useLocale();
  const run = useAction();
  const [creating, setCreating] = useState(false);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{t("title")}</h2>
          <p className="text-sm text-muted-foreground">{t("text")}</p>
        </div>
        <Button variant="outline" onClick={() => setCreating(true)}>
          <PlusIcon aria-hidden />
          {t("newPipeline")}
        </Button>
      </div>
      {pipelines.map((pipeline) => (
        <PipelineCard
          key={pipeline.id}
          slug={slug}
          pipeline={pipeline}
          pipelines={pipelines}
          locked={isPipelineLocked(plan, pipeline)}
        />
      ))}
      <NameDialog
        open={creating}
        onOpenChange={setCreating}
        title={t("newPipeline")}
        description={t("newPipelineText")}
        onSubmit={(name) => run(() => createPipeline(slug, { name, locale }), t("pipelineCreated"))}
      />
    </div>
  );
}

function PipelineCard({
  slug,
  pipeline,
  pipelines,
  locked,
}: {
  slug: string;
  pipeline: PipelineWithStages;
  pipelines: PipelineWithStages[];
  locked: boolean;
}) {
  const tBilling = useTranslations("app.billing");
  const t = useTranslations("app.pipelines");
  const tTable = useTranslations("app.table");
  const run = useAction();
  const showError = useActionError();
  const [stages, setStages] = useState(pipeline.stages);
  const [source, setSource] = useState(pipeline.stages);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adding, setAdding] = useState(false);
  if (source !== pipeline.stages) {
    setSource(pipeline.stages);
    setStages(pipeline.stages);
  }

  // A stable id keeps dnd-kit's accessibility ids equal on the server and the client.
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  async function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const before = stages;
    const next = arrayMove(stages, stages.findIndex((s) => s.id === active.id), stages.findIndex((s) => s.id === over.id));
    setStages(next);
    const result = await reorderStages(slug, { pipelineId: pipeline.id, ids: next.map((s) => s.id) });
    if (!result.ok) {
      setStages(before);
      showError(result);
    }
  }

  const otherPipelines = pipelines.filter((p) => p.id !== pipeline.id && p.stages.length > 0);
  const stageName = (id: string | number) => stages.find((s) => s.id === String(id))?.name ?? "";

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center gap-2">
        <CardTitle className="mr-auto flex items-center gap-2">
          {pipeline.name}
          {pipeline.isDefault ? <Badge variant="secondary">{t("default")}</Badge> : null}
          {locked ? (
            <Badge variant="outline" title={tBilling("lockedPipeline")}>
              {tBilling("lockedBadge")}
            </Badge>
          ) : null}
        </CardTitle>
        <Button variant="ghost" size="sm" onClick={() => setRenaming(true)}>
          <PencilIcon aria-hidden />
          {t("rename")}
        </Button>
        {!pipeline.isDefault ? (
          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(true)}>
            <Trash2Icon aria-hidden />
            {tTable("delete")}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-3">
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{
            screenReaderInstructions: { draggable: t("announce.instructions") },
            announcements: {
              onDragStart: ({ active }) => t("announce.start", { name: stageName(active.id) }),
              onDragOver: ({ active, over }) =>
                over ? t("announce.over", { name: stageName(active.id), position: stages.findIndex((s) => s.id === over.id) + 1 }) : undefined,
              onDragEnd: ({ active, over }) =>
                over ? t("announce.end", { name: stageName(active.id), position: stages.findIndex((s) => s.id === over.id) + 1 }) : undefined,
              onDragCancel: ({ active }) => t("announce.cancel", { name: stageName(active.id) }),
            },
          }}
        >
          <SortableContext items={stages.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <ol className="divide-y divide-white/[0.05] overflow-hidden rounded-xl bg-surface-2/60 ring-1 ring-white/[0.07]" aria-label={t("stagesOf", { name: pipeline.name })}>
              {stages.map((stage) => (
                <StageRow key={stage.id} slug={slug} stage={stage} stages={stages} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        <Button variant="outline" size="sm" className="w-fit" onClick={() => setAdding(true)}>
          <PlusIcon aria-hidden />
          {t("addStage")}
        </Button>
      </CardContent>
      <NameDialog
        open={renaming}
        onOpenChange={setRenaming}
        title={t("renameTitle")}
        defaultName={pipeline.name}
        onSubmit={(name) => run(() => renamePipeline(slug, pipeline.id, { name }), t("saved"))}
      />
      <StageDialog
        open={adding}
        onOpenChange={setAdding}
        title={t("addStage")}
        onSubmit={(values) => run(() => createStage(slug, pipeline.id, values), t("stageCreated"))}
      />
      <MoveDealsDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deletePipelineTitle", { name: pipeline.name })}
        description={t("deletePipelineText")}
        groups={otherPipelines.map((p) => ({ label: p.name, stages: p.stages }))}
        onConfirm={(targetId) => run(() => deletePipeline(slug, pipeline.id, targetId), t("pipelineDeleted"))}
      />
    </Card>
  );
}

function StageRow({ slug, stage, stages }: { slug: string; stage: Stage; stages: Stage[] }) {
  const t = useTranslations("app.pipelines");
  const tTable = useTranslations("app.table");
  const run = useAction();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: stage.id });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "relative z-10 flex items-center gap-2 bg-card p-2 opacity-80 shadow" : "flex items-center gap-2 bg-card p-2"}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={t("dragStage", { name: stage.name })}
        className="flex size-7 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground/70 hover:bg-white/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <GripVerticalIcon className="size-4" aria-hidden />
      </button>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{stage.name}</span>
      <span className="text-sm text-muted-foreground tabular-nums">{t("probability", { value: stage.probability })}</span>
      <Button variant="ghost" size="icon" className="size-8" onClick={() => setEditing(true)} aria-label={t("editStage", { name: stage.name })}>
        <PencilIcon aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-8 text-destructive"
        disabled={stages.length <= 1}
        onClick={() => setDeleting(true)}
        aria-label={t("deleteStage", { name: stage.name })}
        title={stages.length <= 1 ? t("lastStage") : undefined}
      >
        <Trash2Icon aria-hidden />
      </Button>
      <StageDialog
        open={editing}
        onOpenChange={setEditing}
        title={t("editStageTitle")}
        stage={stage}
        onSubmit={(values) => run(() => updateStage(slug, stage.id, values), t("saved"))}
      />
      <MoveDealsDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteStageTitle", { name: stage.name })}
        description={t("deleteStageText")}
        groups={[{ stages: stages.filter((s) => s.id !== stage.id) }]}
        confirmLabel={tTable("delete")}
        onConfirm={(targetId) => run(() => deleteStage(slug, stage.id, targetId), t("stageDeleted"))}
      />
    </li>
  );
}

function NameDialog({
  open,
  onOpenChange,
  title,
  description,
  defaultName = "",
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  defaultName?: string;
  onSubmit: (name: string) => Promise<boolean>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <NameForm title={title} description={description} defaultName={defaultName} onSubmit={onSubmit} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function NameForm({
  title,
  description,
  defaultName,
  onSubmit,
  onDone,
}: {
  title: string;
  description?: string;
  defaultName: string;
  onSubmit: (name: string) => Promise<boolean>;
  onDone: () => void;
}) {
  const t = useTranslations("app.pipelines");
  const tCommon = useTranslations("common");
  const form = useForm<{ name: string }>({
    resolver: zodResolver(pipelineNameSchema),
    defaultValues: { name: defaultName },
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit(async ({ name }) => {
        if (await onSubmit(name)) onDone();
      })}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
      </DialogHeader>
      <FormField id="pipeline-name" label={t("name")} autoComplete="off" error={errors.name} {...form.register("name")} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={isSubmitting}>
          {tCommon("cancel")}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          {tCommon("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

type StageValues = { name: string; probability: string | number };

function StageDialog({
  open,
  onOpenChange,
  title,
  stage,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  stage?: Stage;
  onSubmit: (values: { name: string; probability: number }) => Promise<boolean>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <StageForm title={title} stage={stage} onSubmit={onSubmit} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function StageForm({
  title,
  stage,
  onSubmit,
  onDone,
}: {
  title: string;
  stage?: Stage;
  onSubmit: (values: { name: string; probability: number }) => Promise<boolean>;
  onDone: () => void;
}) {
  const t = useTranslations("app.pipelines");
  const tCommon = useTranslations("common");
  const form = useForm<StageValues, unknown, { name: string; probability: number }>({
    resolver: zodResolver(stageSchema) as unknown as Resolver<StageValues, unknown, { name: string; probability: number }>,
    defaultValues: { name: stage?.name ?? "", probability: stage?.probability ?? 50 },
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        if (await onSubmit(values)) onDone();
      })}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{t("stageText")}</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <FormField id="stage-name" label={t("stageName")} autoComplete="off" error={errors.name} {...form.register("name")} />
        <FormField
          id="stage-probability"
          type="number"
          min={0}
          max={100}
          step={1}
          inputMode="numeric"
          label={t("stageProbability")}
          error={errors.probability}
          {...form.register("probability")}
        />
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={isSubmitting}>
          {tCommon("cancel")}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          {tCommon("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Deleting a stage or pipeline: pick where its deals go. */
function MoveDealsDialog({
  open,
  onOpenChange,
  title,
  description,
  groups,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  groups: { label?: string; stages: Stage[] }[];
  confirmLabel?: string;
  onConfirm: (targetStageId: string) => Promise<boolean>;
}) {
  const t = useTranslations("app.pipelines");
  const tCommon = useTranslations("common");
  const tTable = useTranslations("app.table");
  const [target, setTarget] = useState("");
  const [pending, setPending] = useState(false);
  const empty = groups.every((group) => group.stages.length === 0);

  async function confirm() {
    if (!target) return;
    setPending(true);
    const done = await onConfirm(target);
    setPending(false);
    if (done) {
      setTarget("");
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {empty ? (
          <p className="text-sm text-muted-foreground">{t("noTarget")}</p>
        ) : (
          <Field>
            <FieldLabel htmlFor="move-target">{t("moveDealsTo")}</FieldLabel>
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger id="move-target" className="w-full">
                <SelectValue placeholder={t("chooseStage")} />
              </SelectTrigger>
              <SelectContent>
                {groups.map((group, index) =>
                  group.label ? (
                    <SelectGroup key={index}>
                      <SelectLabel>{group.label}</SelectLabel>
                      {group.stages.map((stage) => (
                        <SelectItem key={stage.id} value={stage.id}>
                          {stage.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ) : (
                    group.stages.map((stage) => (
                      <SelectItem key={stage.id} value={stage.id}>
                        {stage.name}
                      </SelectItem>
                    ))
                  ),
                )}
              </SelectContent>
            </Select>
          </Field>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            {tCommon("cancel")}
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={pending || !target}>
            {pending ? <Spinner /> : null}
            {confirmLabel ?? tTable("delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
