import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { render } from "@react-email/components";
import type { ReactElement } from "react";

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

export async function sendMail({ to, subject, template, actionUrl }: MailInput) {
  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP is not configured");
    }
    console.info(`[mail] SMTP is not configured. To: ${to} | ${subject} | ${actionUrl ?? "-"}`);
    return;
  }

  const [html, text] = await Promise.all([
    render(template),
    render(template, { plainText: true }),
  ]);

  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
    text,
  });
}
