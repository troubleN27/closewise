import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeftIcon } from "lucide-react";
import { toLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { ActivityFeed } from "@/components/crm/activity-feed";
import { DealCardActions, DealStatusBar } from "@/components/crm/deal-actions";
import { DealStatusBadge } from "@/components/crm/deals-view";
import { DetailList } from "@/components/crm/detail-list";
import { LocalDate } from "@/components/crm/local-date";
import { NotesPanel } from "@/components/crm/notes-panel";
import { RecordTabs } from "@/components/crm/record-tabs";
import { TasksPanel } from "@/components/crm/tasks-panel";
import { can, requireWorkspace, requireWorkspacePage } from "@/lib/access";
import { isUuid } from "@/lib/uuid";
import { listActivityFeed } from "@/server/activities";
import { getDeal } from "@/server/deals";
import { listMemberOptions } from "@/server/members";
import { listNotes } from "@/server/notes";
import { listPipelines } from "@/server/pipelines";
import { listRecordTasks } from "@/server/tasks";

type Props = PageProps<"/[locale]/app/[workspace]/deals/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace: slug, id } = await params;
  if (!isUuid(id)) return {};
  try {
    const deal = await getDeal(await requireWorkspace(slug), id);
    return deal ? { title: deal.title } : {};
  } catch {
    return {};
  }
}

export default async function DealPage({ params }: Props) {
  const { locale: rawLocale, workspace: slug, id } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  if (!isUuid(id)) notFound();

  const deal = await getDeal(ctx, id);
  if (!deal) notFound();

  const [t, tFields, tSources, tReasons, tTable, format, pipelines, members, tasks, notes, activity] = await Promise.all([
    getTranslations("app.deals"),
    getTranslations("app.deals.fields"),
    getTranslations("app.contacts.sources"),
    getTranslations("app.deals.lostReasons"),
    getTranslations("app.table"),
    getFormatter(),
    listPipelines(ctx),
    listMemberOptions(ctx),
    listRecordTasks(ctx, { dealId: id }),
    listNotes(ctx, "deal", id),
    listActivityFeed(ctx, "deal", id),
  ]);
  const pipeline = pipelines.find((p) => p.id === deal.pipelineId);
  const money = (value: number) => format.number(value, { style: "currency", currency: deal.currency, maximumFractionDigits: 2 });
  const common = { slug: ctx.slug, pipelines, members, currentUserId: ctx.userId, currency: ctx.currency };
  const source = deal.source && tSources.has(deal.source as Parameters<typeof tSources.has>[0])
    ? tSources(deal.source as Parameters<typeof tSources>[0])
    : deal.source;

  return (
    <>
      <PageHeader
        title={deal.title}
        actions={<DealCardActions {...common} deal={deal} canDelete={can(ctx.role, "record.delete")} />}
      />
      <div className="grid gap-5 p-4 sm:p-6 md:px-7">
        <Link href={`/app/${ctx.slug}/deals?pipeline=${deal.pipelineId}`} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" aria-hidden />
          {t("back")}
        </Link>
        <Card>
          <CardContent className="grid gap-4">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="text-2xl font-semibold tabular-nums">{money(Number(deal.amount))}</span>
              <DealStatusBadge status={deal.status} />
              {pipeline ? <span className="text-sm text-muted-foreground">{pipeline.name}</span> : null}
            </div>
            {pipeline ? (
              <DealStatusBar slug={ctx.slug} dealId={deal.id} status={deal.status} stageId={deal.stageId} stages={pipeline.stages} />
            ) : null}
          </CardContent>
        </Card>
        <RecordTabs
          tabs={[
            {
              id: "overview",
              content: (
                <Card>
                  <CardContent className="grid gap-5">
                    <DetailList
                      empty={tTable("noValue")}
                      items={[
                        { label: tFields("stage"), value: deal.stageName },
                        {
                          label: tFields("contact"),
                          value: deal.contactId && deal.contactName ? (
                            <Link href={`/app/${ctx.slug}/contacts/${deal.contactId}`} className="hover:underline">{deal.contactName}</Link>
                          ) : null,
                        },
                        {
                          label: tFields("company"),
                          value: deal.companyId && deal.companyName ? (
                            <Link href={`/app/${ctx.slug}/companies/${deal.companyId}`} className="hover:underline">{deal.companyName}</Link>
                          ) : null,
                        },
                        { label: tFields("owner"), value: deal.ownerName },
                        {
                          label: tFields("expectedCloseDate"),
                          value: deal.expectedCloseDate
                            ? format.dateTime(new Date(`${deal.expectedCloseDate}T00:00:00Z`), { dateStyle: "medium", timeZone: "UTC" })
                            : null,
                        },
                        { label: tFields("source"), value: source },
                        ...(deal.closedAt ? [{ label: tFields("closedAt"), value: <LocalDate value={deal.closedAt} /> }] : []),
                        ...(deal.status === "lost"
                          ? [
                              { label: tFields("lostReason"), value: deal.lostReason ? tReasons(deal.lostReason) : null },
                              { label: tFields("lostComment"), value: deal.lostComment },
                            ]
                          : []),
                        { label: tFields("createdAt"), value: <LocalDate value={deal.createdAt} /> },
                      ]}
                    />
                    {deal.notes ? (
                      <div>
                        <p className="text-xs text-muted-foreground">{tFields("notes")}</p>
                        <p className="mt-0.5 text-sm whitespace-pre-wrap">{deal.notes}</p>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ),
            },
            {
              id: "tasks",
              count: tasks.filter((task) => !task.completedAt).length,
              content: (
                <TasksPanel
                  tasks={tasks}
                  context={{ slug: ctx.slug, members, currentUserId: ctx.userId, role: ctx.role }}
                  defaults={{
                    deal: { id: deal.id, name: deal.title },
                    contact: deal.contactId && deal.contactName ? { id: deal.contactId, name: deal.contactName } : null,
                    company: deal.companyId && deal.companyName ? { id: deal.companyId, name: deal.companyName } : null,
                  }}
                />
              ),
            },
            {
              id: "notes",
              count: notes.length,
              content: (
                <NotesPanel
                  slug={ctx.slug}
                  entityType="deal"
                  entityId={id}
                  notes={notes}
                  currentUserId={ctx.userId}
                  canManageOthers={can(ctx.role, "note.manageOthers")}
                />
              ),
            },
            { id: "activity", content: <ActivityFeed items={activity} ownType="deal" /> },
          ]}
        />
      </div>
    </>
  );
}
