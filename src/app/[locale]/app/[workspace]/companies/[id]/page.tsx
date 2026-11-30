import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeftIcon } from "lucide-react";
import { toLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { ActivityFeed } from "@/components/crm/activity-feed";
import { DetailList } from "@/components/crm/detail-list";
import { LocalDate } from "@/components/crm/local-date";
import { AddDealButton } from "@/components/crm/deal-actions";
import { LinkedDeals } from "@/components/crm/linked-lists";
import { TasksPanel } from "@/components/crm/tasks-panel";
import { NotesPanel } from "@/components/crm/notes-panel";
import { AddCompanyContactButton, CompanyCardActions } from "@/components/crm/record-actions";
import { RecordTabs } from "@/components/crm/record-tabs";
import { can, requireWorkspace, requireWorkspacePage } from "@/lib/access";
import { isUuid } from "@/lib/uuid";
import { listActivityFeed } from "@/server/activities";
import { getCompany } from "@/server/companies";
import { listCompanyContacts } from "@/server/contacts";
import { listMemberOptions } from "@/server/members";
import { listNotes } from "@/server/notes";
import { listPipelines } from "@/server/pipelines";
import { listLinkedDeals } from "@/server/related";
import { listRecordTasks } from "@/server/tasks";

type Props = PageProps<"/[locale]/app/[workspace]/companies/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace: slug, id } = await params;
  if (!isUuid(id)) return {};
  try {
    const company = await getCompany(await requireWorkspace(slug), id);
    return company ? { title: company.name } : {};
  } catch {
    return {};
  }
}

export default async function CompanyPage({ params }: Props) {
  const { locale: rawLocale, workspace: slug, id } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  if (!isUuid(id)) notFound();

  const company = await getCompany(ctx, id);
  if (!company) notFound();

  const [t, tFields, tSizes, tTable, people, deals, tasks, notes, activity, members, pipelines] = await Promise.all([
    getTranslations("app.companies"),
    getTranslations("app.companies.fields"),
    getTranslations("app.companies.sizes"),
    getTranslations("app.table"),
    listCompanyContacts(ctx, id),
    listLinkedDeals(ctx, { companyId: id }),
    listRecordTasks(ctx, { companyId: id }),
    listNotes(ctx, "company", id),
    listActivityFeed(ctx, "company", id),
    listMemberOptions(ctx),
    listPipelines(ctx),
  ]);

  return (
    <>
      <PageHeader
        title={company.name}
        actions={
          <CompanyCardActions
            slug={ctx.slug}
            members={members}
            currentUserId={ctx.userId}
            canDelete={can(ctx.role, "record.delete")}
            company={company}
          />
        }
      />
      <div className="grid gap-5 p-4 sm:p-6 md:px-7">
        <Link href={`/app/${ctx.slug}/companies`} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" aria-hidden />
          {t("back")}
        </Link>
        <RecordTabs
          tabs={[
            {
              id: "overview",
              content: (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card>
                    <CardContent className="grid gap-5">
                      <DetailList
                        empty={tTable("noValue")}
                        items={[
                          {
                            label: tFields("website"),
                            value: company.website ? (
                              <a href={company.website} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">
                                {company.website.replace(/^https?:\/\//, "")}
                              </a>
                            ) : null,
                          },
                          { label: tFields("industry"), value: company.industry },
                          { label: tFields("size"), value: company.size ? tSizes(company.size) : null },
                          { label: tFields("address"), value: company.address },
                          { label: tFields("owner"), value: company.ownerName },
                          { label: tFields("createdAt"), value: <LocalDate value={company.createdAt} /> },
                        ]}
                      />
                      {company.notes ? (
                        <div>
                          <p className="text-xs text-muted-foreground">{tFields("notes")}</p>
                          <p className="mt-0.5 text-sm whitespace-pre-wrap">{company.notes}</p>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between gap-2">
                      <CardTitle>
                        <h2>
                          {t("employees")} <span className="text-sm font-normal text-muted-foreground tabular-nums">{people.length}</span>
                        </h2>
                      </CardTitle>
                      <AddCompanyContactButton
                        slug={ctx.slug}
                        members={members}
                        currentUserId={ctx.userId}
                        company={{ id: company.id, name: company.name }}
                      />
                    </CardHeader>
                    <CardContent>
                      {people.length === 0 ? (
                        <p className="text-sm text-muted-foreground">{t("noEmployees")}</p>
                      ) : (
                        <ul className="divide-y">
                          {people.map((person) => (
                            <li key={person.id} className="flex flex-wrap items-baseline gap-x-2 py-2 text-sm">
                              <Link href={`/app/${ctx.slug}/contacts/${person.id}`} className="font-medium hover:underline">
                                {[person.firstName, person.lastName].filter(Boolean).join(" ")}
                              </Link>
                              {person.position ? <span className="text-muted-foreground">{person.position}</span> : null}
                              <span className="ml-auto truncate text-xs text-muted-foreground">{person.email ?? person.phone}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </CardContent>
                  </Card>
                </div>
              ),
            },
            {
              id: "deals",
              count: deals.length,
              content: (
                <LinkedDeals
                  slug={ctx.slug}
                  deals={deals}
                  action={
                    <AddDealButton
                      slug={ctx.slug}
                      pipelines={pipelines}
                      members={members}
                      currentUserId={ctx.userId}
                      currency={ctx.currency}
                      defaults={{ company: { id: company.id, name: company.name } }}
                    />
                  }
                />
              ),
            },
            {
              id: "tasks",
              count: tasks.filter((task) => !task.completedAt).length,
              content: (
                <TasksPanel
                  tasks={tasks}
                  context={{ slug: ctx.slug, members, currentUserId: ctx.userId, role: ctx.role }}
                  defaults={{ company: { id: company.id, name: company.name } }}
                />
              ),
            },
            {
              id: "notes",
              count: notes.length,
              content: (
                <NotesPanel
                  slug={ctx.slug}
                  entityType="company"
                  entityId={id}
                  notes={notes}
                  currentUserId={ctx.userId}
                  canManageOthers={can(ctx.role, "note.manageOthers")}
                />
              ),
            },
            { id: "activity", content: <ActivityFeed items={activity} ownType="company" /> },
          ]}
        />
      </div>
    </>
  );
}
