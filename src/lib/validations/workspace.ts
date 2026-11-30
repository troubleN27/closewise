import { z } from "zod";

export const CURRENCIES = ["USD", "EUR", "GBP", "RUB"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const INVITE_ROLES = ["member", "admin"] as const;

/** Error messages are translation keys from `validation.*`. */
export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, "nameMin").max(60, "nameMax"),
  currency: z.enum(CURRENCIES, "currencyRequired"),
  /** "Start with sample data" (true) or "Empty workspace" (false), SPEC §5. */
  withSamples: z.boolean(),
});
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const inviteSchema = z.object({
  invites: z
    .array(
      z.object({
        // Empty rows are allowed and ignored on submit.
        email: z
          .string()
          .trim()
          .toLowerCase()
          .refine((value) => value === "" || z.email().safeParse(value).success, "emailInvalid"),
        role: z.enum(INVITE_ROLES),
      }),
    )
    .max(10),
});
export type InviteInput = z.infer<typeof inviteSchema>;
