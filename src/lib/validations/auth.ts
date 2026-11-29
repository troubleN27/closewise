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
  // Browsers drop tabs/newlines in URLs ("/\t/evil.com" → "//evil.com"), so reject all
  // control characters and whitespace before any prefix checks.
  if (!value || /[\u0000-\u001F\u007F\s\\]/.test(value)) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;

  const base = "http://closewise.invalid";
  try {
    const url = new URL(value, base);
    if (url.origin !== base) return null;
    // Dot-segment normalization can produce a protocol-relative path ("/.//x" → "//x"),
    // so the normalized result is validated again.
    const path = `${url.pathname}${url.search}${url.hash}`;
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
    return path;
  } catch {
    return null;
  }
}
