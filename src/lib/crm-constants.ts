/**
 * Enumerations shared by the database schema, validation and the UI.
 * Pure module (no server imports) so client components can use it too.
 */
export const CONTACT_SOURCES = ["website", "referral", "ads", "cold", "other"] as const;
export type ContactSource = (typeof CONTACT_SOURCES)[number];

export const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"] as const;
export type CompanySize = (typeof COMPANY_SIZES)[number];

export const DEAL_STATUSES = ["open", "won", "lost"] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];

export const LOST_REASONS = ["price", "competitor", "no_budget", "no_response", "timing", "other"] as const;
export type LostReason = (typeof LOST_REASONS)[number];

export const TASK_TYPES = ["call", "meeting", "email", "todo"] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const ENTITY_TYPES = ["contact", "company", "deal", "task"] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

/** Page size of every CRM list (SPEC §6.1). */
export const PAGE_SIZE = 50;
