/**
 * The "Steps" mark travels inside every email as an inline attachment (Content-ID), so it shows
 * even where the app URL is not reachable (localhost) or remote images are blocked.
 */
export const LOGO_CID = "logo@closewise";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Nodemailer attachment for the mark; Nodemailer fetches the PNG from the app itself. */
export const LOGO_ATTACHMENT = { filename: "closewise.png", path: `${APP_URL}/brand/logo-mark.png`, cid: LOGO_CID };
