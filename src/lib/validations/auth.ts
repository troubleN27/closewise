import { z } from "zod";

/** Error messages are translation keys from `validation.*`. */
const email = z.string().trim().toLowerCase().pipe(z.email("emailInvalid"));
const password = z.string().min(8, "passwordMin").max(128, "passwordMax");

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(80, "nameMax"),
  email,
  password,
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "passwordRequired"),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((data) => data.password === data.confirm, { message: "passwordMismatch", path: ["confirm"] });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** Only same-origin relative paths are allowed as post-login redirects. */
export function safeRedirectPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  return value;
}
