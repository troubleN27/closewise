import { z } from "zod";
import { CONTACT_SOURCES, LOST_REASONS, TASK_TYPES } from "@/lib/crm-constants";
import { optionalId, optionalText } from "@/lib/validations/crm";
import { CURRENCIES } from "@/lib/validations/workspace";

/** Pipelines, stages, deals and tasks. Error messages are translation keys from `validation.*`. */

export const MAX_AMOUNT = 999_999_999_999.99;

/** "1 200,50" / "1200.5" / 1200.5 → 1200.5; empty → 0. */
export function parseAmount(value: unknown): unknown {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return value;
  const cleaned = value.replace(/[\s ]/g, "").replace(",", ".");
  if (cleaned === "") return 0;
  return /^\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : Number.NaN;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const optionalDate = z
  .preprocess(
    (value) => (value === "" ? null : value),
    z
      .string()
      .regex(DATE, "dateInvalid")
      .refine((value) => !Number.isNaN(Date.parse(value)), "dateInvalid")
      .nullable()
      .optional(),
  )
  .transform((value) => value ?? null);

export const pipelineNameSchema = z.object({
  name: z.string().trim().min(1, "pipelineNameRequired").max(80, "valueTooLong"),
});

export const stageSchema = z.object({
  name: z.string().trim().min(1, "stageNameRequired").max(60, "valueTooLong"),
  probability: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : value),
    z.number("probabilityInvalid").int("probabilityInvalid").min(0, "probabilityInvalid").max(100, "probabilityInvalid"),
  ),
});
export type StageInput = z.input<typeof stageSchema>;

export const dealSchema = z.object({
  title: z.string().trim().min(1, "dealTitleRequired").max(160, "valueTooLong"),
  amount: z.preprocess(
    parseAmount,
    z.number("amountInvalid").finite("amountInvalid").min(0, "amountInvalid").max(MAX_AMOUNT, "amountInvalid"),
  ),
  currency: z.enum(CURRENCIES, "currencyRequired"),
  pipelineId: z.uuid("stageRequired"),
  stageId: z.uuid("stageRequired"),
  contactId: optionalId,
  companyId: optionalId,
  ownerId: optionalId,
  expectedCloseDate: optionalDate,
  source: z
    .preprocess((value) => (value === "" ? null : value), z.enum(CONTACT_SOURCES).nullable().optional())
    .transform((value) => value ?? null),
  notes: optionalText(5000),
});
export type DealInput = z.input<typeof dealSchema>;
export type DealData = z.output<typeof dealSchema>;

export const moveDealSchema = z.object({
  dealId: z.uuid(),
  stageId: z.uuid(),
  /** The deal right above the drop position (null: top of the column). */
  prevId: z.uuid().nullable().optional(),
  /** The deal right below; used only when `prevId` is not given. */
  nextId: z.uuid().nullable().optional(),
});

export const lostSchema = z.object({
  reason: z.enum(LOST_REASONS, "lostReasonRequired"),
  comment: optionalText(1000),
});
export type LostInput = z.input<typeof lostSchema>;

export const taskSchema = z.object({
  title: z.string().trim().min(1, "taskTitleRequired").max(200, "valueTooLong"),
  type: z.enum(TASK_TYPES),
  /** ISO timestamp with offset (the browser converts its local date and time). */
  dueAt: z
    .preprocess((value) => (value === "" ? null : value), z.iso.datetime({ offset: true, error: "dateInvalid" }).nullable().optional())
    .transform((value) => (value ? new Date(value) : null)),
  assigneeId: optionalId,
  dealId: optionalId,
  contactId: optionalId,
  companyId: optionalId,
  description: optionalText(5000),
});
export type TaskData = z.output<typeof taskSchema>;

/** Client form variant: the due date is a `datetime-local` value converted before sending. */
export const taskFormSchema = taskSchema.extend({
  dueAt: z
    .string()
    .refine((value) => value === "" || !Number.isNaN(new Date(value).getTime()), "dateInvalid"),
});
export type TaskFormData = z.output<typeof taskFormSchema>;

/** `datetime-local` value (browser time) → ISO string, or "" when empty. */
export function localInputToIso(value: string): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

/** Date → `datetime-local` value in the browser's time zone. */
export function isoToLocalInput(value: Date | string | null): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const reorderSchema = z.object({ pipelineId: z.uuid(), ids: z.array(z.uuid()).min(1).max(50) });
