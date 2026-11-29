import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { getDefaultPipeline } from "@/server/pipelines";
import { requireSession } from "@/server/session";
import { getUserWorkspace } from "@/server/workspaces";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/dashboard">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("dashboard") };
}

export default async function DashboardPage({ params }: PageProps<"/[locale]/app/[workspace]/dashboard">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);

  const session = await requireSession(locale);
  const workspace = await getUserWorkspace(session.user.id, slug);
  if (!workspace) notFound();

  const [t, tApp, pipeline] = await Promise.all([
    getTranslations("app.dashboard"),
    getTranslations("app"),
    getDefaultPipeline(workspace.id),
  ]);
  const plan = workspace.plan === "pro" ? "pro" : "free";

  return (
    <>
      <PageHeader title={t("title")} />
      <div className="grid gap-4 p-4 sm:p-6">
        <section>
          <h2 className="text-xl font-semibold tracking-tight">{t("welcome", { name: session.user.name })}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("intro")}</p>
        </section>

        <div className="grid gap-4 lg:grid-cols-3">
          {pipeline ? (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{t("pipelineTitle", { name: pipeline.name })}</CardTitle>
                <CardDescription>{t("pipelineHint")}</CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
                  {pipeline.stages.map((stage, index) => (
                    <li key={stage.id} className="rounded-lg border bg-muted/40 p-3">
                      <span className="text-xs text-muted-foreground">{index + 1}</span>
                      <p className="truncate text-sm font-medium">{stage.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("probability", { value: stage.probability })}
                      </p>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ) : null}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {t("planTitle")}
                <Badge variant={plan === "pro" ? "default" : "secondary"}>{tApp(`plan.${plan}`)}</Badge>
              </CardTitle>
              <CardDescription>{t("planText", { plan: tApp(`plan.${plan}`) })}</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {t("currency", { currency: workspace.currency })}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
