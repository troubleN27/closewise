"use client";

import { useTranslations } from "next-intl";
import {
  Building2Icon,
  KanbanSquareIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  SettingsIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { WorkspaceSwitcher, type SwitcherWorkspace } from "@/components/app/workspace-switcher";
import { UserMenu } from "@/components/app/user-menu";
import { GlobalSearch } from "@/components/app/global-search";

type NavKey = "dashboard" | "deals" | "contacts" | "companies" | "tasks" | "settings";

const NAV: ReadonlyArray<{ key: NavKey; icon: LucideIcon }> = [
  { key: "dashboard", icon: LayoutDashboardIcon },
  { key: "deals", icon: KanbanSquareIcon },
  { key: "contacts", icon: UsersIcon },
  { key: "companies", icon: Building2Icon },
  { key: "tasks", icon: ListChecksIcon },
];

type AppSidebarProps = {
  workspace: SwitcherWorkspace & { plan: string };
  workspaces: SwitcherWorkspace[];
  user: { name: string; email: string; image: string | null };
};

function NavItem({ base, navKey, icon: Icon }: { base: string; navKey: NavKey; icon: LucideIcon }) {
  const t = useTranslations("app.nav");
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const href = `${base}/${navKey}`;
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={t(navKey)}>
        <Link href={href} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)}>
          <Icon />
          <span>{t(navKey)}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar({ workspace, workspaces, user }: AppSidebarProps) {
  const t = useTranslations("app");
  const base = `/app/${workspace.slug}`;

  return (
    <Sidebar collapsible="icon" mobileTitle={workspace.name}>
      <SidebarHeader>
        <WorkspaceSwitcher current={workspace} workspaces={workspaces} />
        <SidebarMenu>
          <SidebarMenuItem>
            <GlobalSearch slug={workspace.slug} />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map((item) => (
                <NavItem key={item.key} base={base} navKey={item.key} icon={item.icon} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              <NavItem base={base} navKey="settings" icon={SettingsIcon} />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={user} profileHref={`${base}/settings/profile`} />
      </SidebarFooter>
      <SidebarRail aria-label={t("toggleSidebar")} title={t("toggleSidebar")} />
    </Sidebar>
  );
}
