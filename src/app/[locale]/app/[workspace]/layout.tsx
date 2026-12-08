import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app/app-sidebar";
import { GlobalSearch } from "@/components/app/global-search";
import { BillingBanners } from "@/components/billing/billing-banners";
import { UpgradeProvider } from "@/components/billing/upgrade-dialog";
import { can, requireWorkspacePage } from "@/lib/access";
import { getBillingState } from "@/server/billing";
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
  const billing = await getBillingState(ctx.organizationId);
  const workspace = {
    id: ctx.organizationId,
    name: ctx.name,
    slug: ctx.slug,
    logo: ctx.logo,
    role: ctx.role,
    plan: ctx.plan,
    isGuest: ctx.isGuest,
  };
  // A guest has a placeholder address; show «Guest access» instead of it.
  const email = ctx.isGuest ? (await getTranslations("guest"))("account") : session.user.email;

  if (session.session.activeOrganizationId !== workspace.id) {
    await syncActiveWorkspace(session.session.id, workspace.id);
  }

  return (
    <SidebarProvider>
      <AppSidebar
        workspace={workspace}
        workspaces={workspaces}
        user={{ name: session.user.name, email, image: session.user.image ?? null }}
      />
      <GlobalSearch slug={ctx.slug} />
      <SidebarInset className="isolate">
        <div aria-hidden className="glow-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem]" />
        <UpgradeProvider slug={ctx.slug} isOwner={can(ctx.role, "billing.manage")}>
          <BillingBanners ctx={ctx} billing={billing} />
          {children}
        </UpgradeProvider>
      </SidebarInset>
    </SidebarProvider>
  );
}
