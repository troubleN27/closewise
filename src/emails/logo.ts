import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * The "Steps" mark travels inside every email as an inline attachment (Content-ID), so it shows
 * even where remote images are blocked. The PNG is read from disk (bundled for production by
 * `outputFileTracingIncludes` in next.config.ts), never fetched over HTTP.
 */
export const LOGO_CID = "logo@closewise";

const LOGO_PATH = path.join(process.cwd(), "public/brand/logo-mark.png");
let logo: Promise<Buffer | null> | null = null;

/** Nodemailer attachments for the mark; empty if the file is missing — the email still goes out. */
export async function logoAttachments() {
  logo ??= readFile(LOGO_PATH).catch((error) => {
    console.error("Email logo is missing", error);
    return null;
  });
  const content = await logo;
  return content ? [{ filename: "closewise.png", content, contentType: "image/png", cid: LOGO_CID }] : [];
}
