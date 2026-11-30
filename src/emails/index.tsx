import "server-only";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { sendMail } from "@/lib/mail";
import { ActionEmail } from "./action-email";

async function common(locale: Locale) {
  const t = await getTranslations({ locale, namespace: "emails.common" });
  return { fallbackLabel: t("fallback"), footer: t("footer") };
}

export async function sendVerificationEmail(params: { to: string; name: string; url: string; locale: Locale }) {
  const t = await getTranslations({ locale: params.locale, namespace: "emails.verify" });
  const shared = await common(params.locale);
  await sendMail({
    to: params.to,
    subject: t("subject"),
    actionUrl: params.url,
    template: (
      <ActionEmail
        lang={params.locale}
        preview={t("preview")}
        heading={t("heading", { name: params.name })}
        paragraphs={[t("body"), t("ignore")]}
        buttonLabel={t("button")}
        url={params.url}
        {...shared}
      />
    ),
  });
}

export async function sendResetPasswordEmail(params: { to: string; name: string; url: string; locale: Locale }) {
  const t = await getTranslations({ locale: params.locale, namespace: "emails.reset" });
  const shared = await common(params.locale);
  await sendMail({
    to: params.to,
    subject: t("subject"),
    actionUrl: params.url,
    template: (
      <ActionEmail
        lang={params.locale}
        preview={t("preview")}
        heading={t("heading", { name: params.name })}
        paragraphs={[t("body"), t("ignore")]}
        buttonLabel={t("button")}
        url={params.url}
        {...shared}
      />
    ),
  });
}

export async function sendInvitationEmail(params: {
  to: string;
  inviterName: string;
  workspaceName: string;
  url: string;
  locale: Locale;
}) {
  const t = await getTranslations({ locale: params.locale, namespace: "emails.invite" });
  const shared = await common(params.locale);
  const values = { inviter: params.inviterName, workspace: params.workspaceName };
  await sendMail({
    to: params.to,
    subject: t("subject", values),
    actionUrl: params.url,
    template: (
      <ActionEmail
        lang={params.locale}
        preview={t("preview", values)}
        heading={t("heading", values)}
        paragraphs={[t("body", values), t("expires")]}
        buttonLabel={t("button")}
        url={params.url}
        {...shared}
      />
    ),
  });
}

type BillingEmail = { to: string; name: string; workspaceName: string; url: string; locale: Locale };
type BillingEmailKind = "trialStarted" | "trialEnding" | "paymentFailed";

/** Billing emails to the workspace owner (PRD §11): trial started, trial ending, payment problem. */
async function sendBillingEmail(kind: BillingEmailKind, params: BillingEmail & { date?: string }) {
  const t = await getTranslations({ locale: params.locale, namespace: "emails" });
  const shared = await common(params.locale);
  const values = { name: params.name, workspace: params.workspaceName, date: params.date ?? "" };
  const text = (key: "subject" | "preview" | "heading" | "body" | "note" | "button") =>
    t(`${kind}.${key}` as `trialStarted.${typeof key}`, values);
  await sendMail({
    to: params.to,
    subject: text("subject"),
    actionUrl: params.url,
    template: (
      <ActionEmail
        lang={params.locale}
        preview={text("preview")}
        heading={text("heading")}
        paragraphs={[text("body"), text("note")]}
        buttonLabel={text("button")}
        url={params.url}
        {...shared}
      />
    ),
  });
}

export const sendTrialStartedEmail = (params: BillingEmail & { date: string }) => sendBillingEmail("trialStarted", params);
export const sendTrialEndingEmail = (params: BillingEmail & { date: string }) => sendBillingEmail("trialEnding", params);
export const sendPaymentFailedEmail = (params: BillingEmail) => sendBillingEmail("paymentFailed", params);