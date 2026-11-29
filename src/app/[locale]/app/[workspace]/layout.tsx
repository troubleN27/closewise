import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app/app-sidebar";
import { requireSession } from "@/server/session";
import { getUserWorkspace, listUserWorkspaces, syncActiveWorkspace } from "@/server/workspaces";

export default async function WorkspaceLayout({ children, params }: LayoutProps<"/[locale]/app/[workspace]">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);

  const session = await requireSession(locale, `/${locale}/app/${slug}/dashboard`);
  const [workspace, workspaces] = await Promise.all([
    getUserWorkspace(session.user.id, slug),
    listUserWorkspaces(session.user.id),
  ]);
  // Non-members get a 404 so workspace existence is not revealed.
  if (!workspace) notFound();

  if (session.session.activeOrganizationId !== workspace.id) {
    await syncActiveWorkspace(session.session.id, workspace.id);
  }

  return (
    <SidebarProvider>
      <AppSidebar
        workspace={{ ...workspace, plan: workspace.plan ?? "free" }}
        workspaces={workspaces}
        user={{ name: session.user.name, email: session.user.email, image: session.user.image ?? null }}
      />
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  );
}
