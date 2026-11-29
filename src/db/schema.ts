import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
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
    ...timestamps,
  },
  (t) => [
    check("subscriptions_plan_check", sql`${t.plan} in ('free', 'pro')`),
    check("subscriptions_interval_check", sql`${t.interval} is null or ${t.interval} in ('month', 'year')`),
  ],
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
