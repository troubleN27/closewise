import { setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app/app-sidebar";
import { requireWorkspacePage } from "@/lib/access";
import { requireSession } from "@/server/session";
import { listUserWorkspaces, syncActiveWorkspace } from "@/server/workspaces";

export default async function WorkspaceLayout({ children, params }: LayoutProps<"/[locale]/app/[workspace]">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);

  const session = await requireSession(locale, `/${locale}/app/${slug}/dashboard`);
  // Non-members get a 404 so workspace existence is not revealed.
  const [ctx, workspaces] = await Promise.all([
    requireWorkspacePage(locale, slug),
    listUserWorkspaces(session.user.id),
  ]);
  const workspace = { id: ctx.organizationId, name: ctx.name, slug: ctx.slug, logo: ctx.logo, role: ctx.role, plan: ctx.plan };

  if (session.session.activeOrganizationId !== workspace.id) {
    await syncActiveWorkspace(session.session.id, workspace.id);
  }

  return (
    <SidebarProvider>
      <AppSidebar
        workspace={workspace}
        workspaces={workspaces}
        user={{ name: session.user.name, email: session.user.email, image: session.user.image ?? null }}
      />
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  );
}
