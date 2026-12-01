import { cn } from "@/lib/utils";
import { getFormatter, getTranslations } from "next-intl/server";
import { HistoryIcon } from "lucide-react";
import { LocalDate } from "@/components/crm/local-date";
import type { FieldChange } from "@/lib/changes";
import type { ActivityRow } from "@/server/activities";

const KNOWN_ACTIONS = [
  "created",
  "updated",
  "note_added",
  "stage_changed",
  "won",
  "lost",
  "reopened",
  "task_completed",
  "task_reopened",
] as const;
type KnownAction = (typeof KNOWN_ACTIONS)[number];

/** Timeline dot per kind of event; anything else keeps the brand gradient. */
const DOT: Partial<Record<KnownAction, string>> = {
  stage_changed: "bg-tone-azure shadow-[0_0_0_3px_var(--background),0_0_12px_rgb(61_139_255/60%)]",
  note_added: "bg-tone-electric shadow-[0_0_0_3px_var(--background),0_0_12px_rgb(84_112_255/55%)]",
  task_completed: "bg-tone-lemon shadow-[0_0_0_3px_var(--background),0_0_12px_rgb(242_255_92/45%)]",
  won: "bg-success shadow-[0_0_0_3px_var(--background),0_0_12px_rgb(111_240_160/50%)]",
  lost: "bg-destructive shadow-[0_0_0_3px_var(--background),0_0_12px_rgb(255_90_95/50%)]",
};

function isKnownAction(value: string): value is KnownAction {
  return (KNOWN_ACTIONS as readonly string[]).includes(value);
}

type Meta = {
  changes?: FieldChange[];
  excerpt?: string;
  title?: string;
  fromStage?: string | null;
  toStage?: string | null;
  reason?: string;
  comment?: string | null;
};

/** Activity feed of a card (server-rendered). `ownType` entries are the card's own; others get a label. */
export async function ActivityFeed({ items, ownType }: { items: ActivityRow[]; ownType: "contact" | "company" | "deal" }) {
  const [t, tSources, tSizes, tTypes, tReasons, format] = await Promise.all([
    getTranslations("app.activity"),
    getTranslations("app.contacts.sources"),
    getTranslations("app.companies.sizes"),
    getTranslations("app.tasks.types"),
    getTranslations("app.deals.lostReasons"),
    getFormatter(),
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

  const translated = (translate: typeof tSources | typeof tSizes | typeof tTypes, text: string) =>
    (translate.has as (key: string) => boolean)(text) ? (translate as (key: string) => string)(text) : text;

  const valueText = (field: string, value: unknown): React.ReactNode => {
    if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
      return t("empty_value");
    }
    if (Array.isArray(value)) return value.join(", ");
    const text = String(value);
    if (field === "source") return translated(tSources, text);
    if (field === "size") return translated(tSizes, text);
    if (field === "type") return translated(tTypes, text);
    if (field === "dueAt") return <LocalDate value={text} options={{ dateStyle: "medium", timeStyle: "short" }} />;
    if (field === "expectedCloseDate") {
      return format.dateTime(new Date(`${text}T00:00:00Z`), { dateStyle: "medium", timeZone: "UTC" });
    }
    if (field === "amount") return format.number(Number(text), { maximumFractionDigits: 2 });
    return text;
  };

  return (
    <ol className="relative grid gap-5 border-l border-white/[0.08] pl-5">
      {items.map((item) => {
        const meta = (item.meta ?? {}) as Meta;
        const changes = Array.isArray(meta.changes) ? meta.changes : [];
        const related = item.entityType !== ownType;
        const relatedName = item.contactName ?? meta.title;
        return (
          <li key={item.id} className="relative text-sm">
            <span
              className={cn(
                "absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full",
                (isKnownAction(item.action) && DOT[item.action]) ||
                  "brand-fill shadow-[0_0_0_3px_var(--background),0_0_12px_rgb(0_201_255/55%)]",
              )}
              aria-hidden
            />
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
            {item.action === "stage_changed" && (meta.fromStage || meta.toStage) ? (
              <p className="mt-1 text-muted-foreground">
                <span className="line-through decoration-muted-foreground/50">{meta.fromStage ?? t("empty_value")}</span>
                {" → "}
                <span className="text-foreground">{meta.toStage ?? t("empty_value")}</span>
              </p>
            ) : null}
            {item.action === "lost" && meta.reason ? (
              <p className="mt-1 text-muted-foreground">
                {t("lostReason")}: {translated(tReasons as typeof tTypes, meta.reason)}
                {meta.comment ? ` — «${meta.comment}»` : ""}
              </p>
            ) : null}
            {changes.length > 0 ? (
              <ul className="mt-1 grid gap-0.5 text-muted-foreground">
                {changes.map((change, index) =>
                  change.field === "tagAdded" ? (
                    <li key={index}>
                      {t("tagAdded")}: {valueText(change.field, change.to)}
                    </li>
                  ) : (
                    <li key={index}>
                      {fieldLabel(change.field)}:{" "}
                      <span className="line-through decoration-muted-foreground/50">{valueText(change.field, change.from)}</span>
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
