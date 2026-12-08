import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { render } from "@react-email/components";
import type { ReactElement } from "react";
import { logoAttachments } from "@/emails/logo";
import { isGuestEmail } from "@/lib/guest";

type MailInput = {
  to: string;
  subject: string;
  template: ReactElement;
  /** Main action link; logged in development when SMTP is not configured. */
  actionUrl?: string;
};

let transporter: Transporter | null = null;

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

function getTransporter(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    });
  }
  return transporter;
}

/**
 * End-to-end tests run the app with `MAIL_CAPTURE_DIR`: messages are written there as JSON
 * files instead of being sent, so a test can open the link from the email.
 */
async function captureMail(dir: string, { to, subject, actionUrl }: Omit<MailInput, "template">) {
  await mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
  await writeFile(path.join(dir, name), JSON.stringify({ to, subject, actionUrl: actionUrl ?? null }), "utf8");
}

export async function sendMail({ to, subject, template, actionUrl }: MailInput) {
  // Guest users have no real mailbox and never get emails (guest access SPEC §3).
  if (isGuestEmail(to)) return;

  const captureDir = process.env.MAIL_CAPTURE_DIR;
  if (captureDir && process.env.NODE_ENV !== "production") {
    await captureMail(captureDir, { to, subject, actionUrl });
    return;
  }

  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP is not configured");
    }
    console.info(`[mail] SMTP is not configured. To: ${to} | ${subject} | ${actionUrl ?? "-"}`);
    return;
  }

  const [html, text, attachments] = await Promise.all([
    render(template),
    render(template, { plainText: true }),
    logoAttachments(),
  ]);

  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
    text,
    attachments,
  });
}
