import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { requireSession } from "@/server/session";
import { getUserWorkspace } from "@/server/workspaces";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/settings">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("settings") };
}

export default async function SettingsPage({ params }: PageProps<"/[locale]/app/[workspace]/settings">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);

  const session = await requireSession(locale);
  const workspace = await getUserWorkspace(session.user.id, slug);
  if (!workspace) notFound();

  const [tNav, tEmpty, tSettings, tApp] = await Promise.all([
    getTranslations("app.nav"),
    getTranslations("app.empty.settings"),
    getTranslations("app.settings"),
    getTranslations("app"),
  ]);
  const role = workspace.role === "owner" || workspace.role === "admin" ? workspace.role : "member";
  const rows = [
    { label: tSettings("name"), value: workspace.name },
    { label: tSettings("slug"), value: workspace.slug },
    { label: tSettings("currency"), value: workspace.currency },
    { label: tSettings("plan"), value: tApp(`plan.${workspace.plan === "pro" ? "pro" : "free"}`) },
    { label: tSettings("role"), value: tApp(`roles.${role}`) },
  ];

  return (
    <>
      <PageHeader title={tNav("settings")} />
      <div className="p-4 sm:p-6">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>{tEmpty("title")}</CardTitle>
            <CardDescription>{tEmpty("text")}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="divide-y text-sm">
              {rows.map((row) => (
                <div key={row.label} className="grid gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="font-medium sm:col-span-2">{row.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
