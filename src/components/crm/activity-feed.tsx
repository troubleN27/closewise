import { getTranslations } from "next-intl/server";
import { HistoryIcon } from "lucide-react";
import { LocalDate } from "@/components/crm/local-date";
import type { FieldChange } from "@/lib/changes";
import type { ActivityRow } from "@/server/activities";

const KNOWN_ACTIONS = ["created", "updated", "note_added", "stage_changed", "won", "lost", "reopened", "task_completed"] as const;
type KnownAction = (typeof KNOWN_ACTIONS)[number];

function isKnownAction(value: string): value is KnownAction {
  return (KNOWN_ACTIONS as readonly string[]).includes(value);
}

/** Activity feed of a card (server-rendered). `ownType` entries are the card's own; others get a label. */
export async function ActivityFeed({ items, ownType }: { items: ActivityRow[]; ownType: "contact" | "company" }) {
  const [t, tSources, tSizes] = await Promise.all([
    getTranslations("app.activity"),
    getTranslations("app.contacts.sources"),
    getTranslations("app.companies.sizes"),
  ]);

  if (items.length === 0) {
    return (
      <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
        <HistoryIcon className="size-4" aria-hidden />
        {t("empty")}
      </p>
    );
  }

  const fieldLabel = (field: string) =>
    t.has(`fields.${field}` as Parameters<typeof t.has>[0]) ? t(`fields.${field}` as Parameters<typeof t>[0]) : field;

  const valueText = (field: string, value: unknown): string => {
    if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
      return t("empty_value");
    }
    if (Array.isArray(value)) return value.join(", ");
    const text = String(value);
    if (field === "source" && tSources.has(text as Parameters<typeof tSources.has>[0])) {
      return tSources(text as Parameters<typeof tSources>[0]);
    }
    if (field === "size" && tSizes.has(text as Parameters<typeof tSizes.has>[0])) {
      return tSizes(text as Parameters<typeof tSizes>[0]);
    }
    return text;
  };

  return (
    <ol className="relative grid gap-4 border-l pl-5">
      {items.map((item) => {
        const meta = (item.meta ?? {}) as { changes?: FieldChange[]; excerpt?: string; title?: string };
        const changes = Array.isArray(meta.changes) ? meta.changes : [];
        const related = item.entityType !== ownType;
        const relatedName = item.contactName ?? meta.title;
        return (
          <li key={item.id} className="relative text-sm">
            <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-background bg-primary" aria-hidden />
            <p>
              {related ? (
                <span className="mr-1 text-muted-foreground">
                  {t(`entity.${item.entityType}`)}
                  {relatedName ? ` «${relatedName}»` : ""}:
                </span>
              ) : null}
              <span className="font-medium">{item.actorName ?? t("unknownActor")}</span>{" "}
              {isKnownAction(item.action) ? t(item.action) : t("other")}
            </p>
            {changes.length > 0 ? (
              <ul className="mt-1 grid gap-0.5 text-muted-foreground">
                {changes.map((change, index) =>
                  change.field === "tagAdded" ? (
                    <li key={index}>
                      {t("tagAdded")}: {valueText(change.field, change.to)}
                    </li>
                  ) : (
                    <li key={index}>
                      {fieldLabel(change.field)}: <span className="line-through decoration-muted-foreground/50">{valueText(change.field, change.from)}</span>
                      {" → "}
                      <span className="text-foreground">{valueText(change.field, change.to)}</span>
                    </li>
                  ),
                )}
              </ul>
            ) : null}
            {meta.excerpt ? <p className="mt-1 line-clamp-2 text-muted-foreground">«{meta.excerpt}»</p> : null}
            <LocalDate
              value={item.createdAt}
              options={{ dateStyle: "medium", timeStyle: "short" }}
              className="mt-0.5 block text-xs text-muted-foreground"
            />
          </li>
        );
      })}
    </ol>
  );
}
