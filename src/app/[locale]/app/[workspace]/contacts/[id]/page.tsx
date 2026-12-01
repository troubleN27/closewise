import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeftIcon } from "lucide-react";
import { toLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { toneOf } from "@/lib/neon";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { ActivityFeed } from "@/components/crm/activity-feed";
import { DetailList } from "@/components/crm/detail-list";
import { LocalDate } from "@/components/crm/local-date";
import { AddDealButton } from "@/components/crm/deal-actions";
import { LinkedDeals } from "@/components/crm/linked-lists";
import { TasksPanel } from "@/components/crm/tasks-panel";
import { NotesPanel } from "@/components/crm/notes-panel";
import { ContactCardActions } from "@/components/crm/record-actions";
import { RecordTabs } from "@/components/crm/record-tabs";
import { can, requireWorkspace, requireWorkspacePage } from "@/lib/access";
import { isUuid } from "@/lib/uuid";
import { listActivityFeed } from "@/server/activities";
import { getContact } from "@/server/contacts";
import { listMemberOptions } from "@/server/members";
import { listNotes } from "@/server/notes";
import { listPipelines } from "@/server/pipelines";
import { listLinkedDeals } from "@/server/related";
import { listRecordTasks } from "@/server/tasks";

type Props = PageProps<"/[locale]/app/[workspace]/contacts/[id]">;

const fullName = (contact: { firstName: string; lastName: string | null }) =>
  [contact.firstName, contact.lastName].filter(Boolean).join(" ");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace: slug, id } = await params;
  if (!isUuid(id)) return {};
  try {
    const contact = await getContact(await requireWorkspace(slug), id);
    return contact ? { title: fullName(contact) } : {};
  } catch {
    return {};
  }
}

export default async function ContactPage({ params }: Props) {
  const { locale: rawLocale, workspace: slug, id } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  if (!isUuid(id)) notFound();

  const contact = await getContact(ctx, id);
  if (!contact) notFound();

  const [t, tFields, tSources, tTable, deals, tasks, notes, activity, members, pipelines] = await Promise.all([
    getTranslations("app.contacts"),
    getTranslations("app.contacts.fields"),
    getTranslations("app.contacts.sources"),
    getTranslations("app.table"),
    listLinkedDeals(ctx, { contactId: id }),
    listRecordTasks(ctx, { contactId: id }),
    listNotes(ctx, "contact", id),
    listActivityFeed(ctx, "contact", id),
    listMemberOptions(ctx),
    listPipelines(ctx),
  ]);
  const name = fullName(contact);
  const common = { slug: ctx.slug, pipelines, members, currentUserId: ctx.userId, currency: ctx.currency };

  return (
    <>
      <PageHeader
        title={name}
        actions={
          <ContactCardActions
            slug={ctx.slug}
            members={members}
            currentUserId={ctx.userId}
            canDelete={can(ctx.role, "record.delete")}
            contact={contact}
          />
        }
      />
      <div className="grid gap-5 p-4 sm:p-6 md:px-7">
        <Link href={`/app/${ctx.slug}/contacts`} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" aria-hidden />
          {t("back")}
        </Link>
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
                        { label: tFields("email"), value: contact.email ? <a href={`mailto:${contact.email}`} className="hover:underline">{contact.email}</a> : null },
                        { label: tFields("phone"), value: contact.phone ? <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{contact.phone}</a> : null },
                        { label: tFields("position"), value: contact.position },
                        {
                          label: tFields("company"),
                          value: contact.companyId && contact.companyName ? (
                            <Link href={`/app/${ctx.slug}/companies/${contact.companyId}`} className="hover:underline">{contact.companyName}</Link>
                          ) : null,
                        },
                        { label: tFields("source"), value: contact.source ? tSources(contact.source) : null },
                        { label: tFields("owner"), value: contact.ownerName },
                        {
                          label: tFields("tags"),
                          value: contact.tags.length ? (
                            <span className="flex flex-wrap gap-1">
                              {contact.tags.map((tag) => <Badge key={tag} variant={toneOf(tag) as "violet" | "lime" | "pink"}>{tag}</Badge>)}
                            </span>
                          ) : null,
                        },
                        { label: tFields("createdAt"), value: <LocalDate value={contact.createdAt} /> },
                      ]}
                    />
                    {contact.notes ? (
                      <div>
                        <p className="text-xs text-muted-foreground">{tFields("notes")}</p>
                        <p className="mt-0.5 text-sm whitespace-pre-wrap">{contact.notes}</p>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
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
                      {...common}
                      defaults={{
                        contact: { id: contact.id, name, companyId: contact.companyId, companyName: contact.companyName },
                      }}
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
                  defaults={{
                    contact: { id: contact.id, name },
                    company: contact.companyId && contact.companyName ? { id: contact.companyId, name: contact.companyName } : null,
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
                  entityType="contact"
                  entityId={id}
                  notes={notes}
                  currentUserId={ctx.userId}
                  canManageOthers={can(ctx.role, "note.manageOthers")}
                />
              ),
            },
            { id: "activity", content: <ActivityFeed items={activity} ownType="contact" /> },
          ]}
        />
      </div>
    </>
  );
}
