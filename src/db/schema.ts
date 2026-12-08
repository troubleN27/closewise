import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import {
  COMPANY_SIZES,
  CONTACT_SOURCES,
  DEAL_STATUSES,
  ENTITY_TYPES,
  LOST_REASONS,
  TASK_TYPES,
} from "../lib/crm-constants";
import { organization, user } from "./auth-schema";

export * from "./auth-schema";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

const organizationId = () =>
  uuid("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" });

const createdBy = () => uuid("created_by").references(() => user.id, { onDelete: "set null" });

export const subscriptions = pgTable(
  "subscriptions",
  {
    organizationId: uuid("organization_id")
      .primaryKey()
      .references(() => organization.id, { onDelete: "cascade" }),
    plan: text("plan", { enum: ["free", "pro"] }).notNull().default("free"),
    status: text("status"),
    interval: text("interval", { enum: ["month", "year"] }),
    stripeCustomerId: text("stripe_customer_id").unique(),
    stripeSubscriptionId: text("stripe_subscription_id").unique(),
    stripePriceId: text("stripe_price_id"),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    trialEnd: timestamp("trial_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    pastDueSince: timestamp("past_due_since", { withTimezone: true }),
    /** The workspace already had a Pro trial — Checkout grants the 14-day trial only once (SPEC §7.4). */
    trialUsed: boolean("trial_used").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    check("subscriptions_plan_check", sql`${t.plan} in ('free', 'pro')`),
    check("subscriptions_interval_check", sql`${t.interval} is null or ${t.interval} in ('month', 'year')`),
  ],
);

/** Processed Stripe webhook events — a repeated delivery is acknowledged without processing (SPEC §7.5). */
export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Guest sign-ins per UTC day: one row per hashed IP (`ip:…`) plus a site-wide `all` row. */
export const guestSignups = pgTable(
  "guest_signups",
  {
    day: date("day").notNull(),
    key: text("key").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.key] })],
);

export const pipelines = pgTable(
  "pipelines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    createdBy: createdBy(),
    ...timestamps,
  },
  (t) => [index("pipelines_org_position_idx").on(t.organizationId, t.position)],
);

export const stages = pgTable(
  "stages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    pipelineId: uuid("pipeline_id")
      .notNull()
      .references(() => pipelines.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    probability: integer("probability").notNull().default(0),
    createdBy: createdBy(),
    ...timestamps,
  },
  (t) => [
    index("stages_org_pipeline_position_idx").on(t.organizationId, t.pipelineId, t.position),
    check("stages_probability_check", sql`${t.probability} between 0 and 100`),
  ],
);

const isSample = () => boolean("is_sample").notNull().default(false);
const userRef = (name: string) => uuid(name).references(() => user.id, { onDelete: "set null" });
const inList = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(", "));

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    name: text("name").notNull(),
    website: text("website"),
    industry: text("industry"),
    size: text("size", { enum: COMPANY_SIZES }),
    address: text("address"),
    ownerId: userRef("owner_id"),
    notes: text("notes"),
    isSample: isSample(),
    createdBy: createdBy(),
    ...timestamps,
  },
  (t) => [
    index("companies_org_name_idx").on(t.organizationId, t.name),
    index("companies_org_owner_idx").on(t.organizationId, t.ownerId),
    index("companies_org_created_idx").on(t.organizationId, t.createdAt),
    index("companies_search_idx").using("gin", sql`to_tsvector('simple', coalesce(${t.name}, ''))`),
    check("companies_size_check", sql`${t.size} is null or ${t.size} in (${inList(COMPANY_SIZES)})`),
  ],
);

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name"),
    email: text("email"),
    phone: text("phone"),
    position: text("position"),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
    source: text("source", { enum: CONTACT_SOURCES }),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    ownerId: userRef("owner_id"),
    notes: text("notes"),
    isSample: isSample(),
    createdBy: createdBy(),
    ...timestamps,
  },
  (t) => [
    index("contacts_org_email_idx").on(t.organizationId, t.email),
    index("contacts_org_owner_idx").on(t.organizationId, t.ownerId),
    index("contacts_org_company_idx").on(t.organizationId, t.companyId),
    index("contacts_org_created_idx").on(t.organizationId, t.createdAt),
    index("contacts_tags_idx").using("gin", t.tags),
    index("contacts_search_idx").using(
      "gin",
      sql`to_tsvector('simple', coalesce(${t.firstName}, '') || ' ' || coalesce(${t.lastName}, '') || ' ' || coalesce(${t.email}, ''))`,
    ),
    check("contacts_source_check", sql`${t.source} is null or ${t.source} in (${inList(CONTACT_SOURCES)})`),
  ],
);

export const deals = pgTable(
  "deals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    title: text("title").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull().default("0"),
    currency: text("currency").notNull(),
    pipelineId: uuid("pipeline_id")
      .notNull()
      .references(() => pipelines.id, { onDelete: "restrict" }),
    stageId: uuid("stage_id")
      .notNull()
      .references(() => stages.id, { onDelete: "restrict" }),
    /** Order inside a kanban column (fractional, SPEC §6.3). */
    position: numeric("position").notNull().default("0"),
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
    ownerId: userRef("owner_id"),
    expectedCloseDate: date("expected_close_date"),
    source: text("source"),
    status: text("status", { enum: DEAL_STATUSES }).notNull().default("open"),
    lostReason: text("lost_reason", { enum: LOST_REASONS }),
    lostComment: text("lost_comment"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    notes: text("notes"),
    isSample: isSample(),
    createdBy: createdBy(),
    ...timestamps,
  },
  (t) => [
    index("deals_org_board_idx").on(t.organizationId, t.pipelineId, t.stageId, t.position),
    index("deals_org_status_owner_idx").on(t.organizationId, t.status, t.ownerId),
    index("deals_org_contact_idx").on(t.organizationId, t.contactId),
    index("deals_org_company_idx").on(t.organizationId, t.companyId),
    index("deals_search_idx").using("gin", sql`to_tsvector('simple', coalesce(${t.title}, ''))`),
    check("deals_status_check", sql`${t.status} in (${inList(DEAL_STATUSES)})`),
    check("deals_lost_reason_check", sql`${t.lostReason} is null or ${t.lostReason} in (${inList(LOST_REASONS)})`),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    title: text("title").notNull(),
    type: text("type", { enum: TASK_TYPES }).notNull().default("todo"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    assigneeId: userRef("assignee_id"),
    dealId: uuid("deal_id").references(() => deals.id, { onDelete: "set null" }),
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
    description: text("description"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    isSample: isSample(),
    createdBy: createdBy(),
    ...timestamps,
  },
  (t) => [
    index("tasks_org_assignee_idx").on(t.organizationId, t.assigneeId, t.completedAt, t.dueAt),
    index("tasks_org_deal_idx").on(t.organizationId, t.dealId),
    index("tasks_org_contact_idx").on(t.organizationId, t.contactId),
    index("tasks_org_company_idx").on(t.organizationId, t.companyId),
    index("tasks_search_idx").using("gin", sql`to_tsvector('simple', coalesce(${t.title}, ''))`),
    check("tasks_type_check", sql`${t.type} in (${inList(TASK_TYPES)})`),
  ],
);

export const notes = pgTable(
  "notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    body: text("body").notNull(),
    authorId: userRef("author_id"),
    dealId: uuid("deal_id").references(() => deals.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "cascade" }),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "cascade" }),
    isSample: isSample(),
    createdBy: createdBy(),
    ...timestamps,
  },
  (t) => [
    index("notes_org_deal_idx").on(t.organizationId, t.dealId, t.createdAt),
    index("notes_org_contact_idx").on(t.organizationId, t.contactId, t.createdAt),
    index("notes_org_company_idx").on(t.organizationId, t.companyId, t.createdAt),
    // A note belongs to exactly one record.
    check("notes_single_parent_check", sql`num_nonnulls(${t.dealId}, ${t.contactId}, ${t.companyId}) = 1`),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    actorId: userRef("actor_id"),
    entityType: text("entity_type", { enum: ENTITY_TYPES }).notNull(),
    entityId: uuid("entity_id").notNull(),
    /** created, updated, stage_changed, won, lost, task_completed, note_added… */
    action: text("action").notNull(),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("activities_org_entity_idx").on(t.organizationId, t.entityType, t.entityId, t.createdAt),
    check("activities_entity_type_check", sql`${t.entityType} in (${inList(ENTITY_TYPES)})`),
  ],
);
