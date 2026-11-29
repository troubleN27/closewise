import { z } from "zod";
import { locales } from "@/i18n/routing";
import { ASSIGNABLE_ROLES } from "@/lib/permissions";
import { CURRENCIES } from "@/lib/validations/workspace";

/** Error messages are translation keys from `validation.*`. */

/** Images (logo, avatar) are stored as small data URLs; the browser resizes them to 256px first. */
export const MAX_IMAGE_BYTES = 200 * 1024;
const IMAGE_DATA_URL = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

export const imageSchema = z
  .string()
  .refine((value) => IMAGE_DATA_URL.test(value), "imageInvalid")
  .refine((value) => Math.floor(((value.length - value.indexOf(",") - 1) * 3) / 4) <= MAX_IMAGE_BYTES, "imageTooLarge");

/** `null` removes the image. */
const optionalImage = imageSchema.nullable();

export const workspaceSettingsSchema = z.object({
  name: z.string().trim().min(2, "nameMin").max(60, "nameMax"),
  currency: z.enum(CURRENCIES, "currencyRequired"),
  /** Omitted = unchanged. */
  logo: optionalImage.optional(),
});
export type WorkspaceSettingsInput = z.infer<typeof workspaceSettingsSchema>;

export const deleteWorkspaceSchema = z.object({ confirmName: z.string().trim().min(1, "confirmNameMismatch") });

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("emailInvalid")),
  role: z.enum(ASSIGNABLE_ROLES),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const memberRoleSchema = z.object({
  memberId: z.uuid(),
  role: z.enum(ASSIGNABLE_ROLES),
});

export const removeMemberSchema = z.object({
  memberId: z.uuid(),
  reassignToUserId: z.uuid("reassignRequired"),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(80, "nameMax"),
  /** Omitted = unchanged (keeps e.g. a Google photo URL). */
  image: optionalImage.optional(),
  locale: z.enum(locales),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "passwordRequired"),
    newPassword: z.string().min(8, "passwordMin").max(128, "passwordMax"),
    confirm: z.string(),
  })
  .refine((data) => data.newPassword === data.confirm, { message: "passwordMismatch", path: ["confirm"] });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
