"use client";

import { useRef } from "react";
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
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Logo, LogoMark } from "@/components/brand/logo";
import { WorkspaceSwitcher, type SwitcherWorkspace } from "@/components/app/workspace-switcher";
import { UserMenu } from "@/components/app/user-menu";
import { gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

type NavKey = "dashboard" | "deals" | "contacts" | "companies" | "tasks" | "settings";

const NAV: ReadonlyArray<{ key: NavKey; icon: LucideIcon }> = [
  { key: "dashboard", icon: LayoutDashboardIcon },
  { key: "deals", icon: KanbanSquareIcon },
  { key: "contacts", icon: UsersIcon },
  { key: "companies", icon: Building2Icon },
  { key: "tasks", icon: ListChecksIcon },
];

type AppSidebarProps = {
  workspace: SwitcherWorkspace & { plan: string; isGuest?: boolean };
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
      <SidebarMenuButton asChild isActive={active} tooltip={t(navKey)} className="relative z-10">
        <Link href={href} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)}>
          <Icon />
          <span>{t(navKey)}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

type Box = { top: number; left: number; width: number; height: number };

/**
 * The gradient pill glides from the previous section to the new one. The active item paints its
 * own gradient (so the server render is right); while the pill travels, that fill is held back.
 */
function useActiveGlide(root: React.RefObject<HTMLDivElement | null>, pill: React.RefObject<HTMLDivElement | null>) {
  const pathname = usePathname();
  const previous = useRef<Box | null>(null);

  useGSAP(
    () => {
      const container = root.current;
      const indicator = pill.current;
      if (!container || !indicator) return;
      const active = container.querySelector<HTMLElement>('[data-sidebar="menu-button"][data-active="true"]');
      if (!active) {
        previous.current = null;
        return;
      }
      const outer = container.getBoundingClientRect();
      const inner = active.getBoundingClientRect();
      const next: Box = { top: inner.top - outer.top, left: inner.left - outer.left, width: inner.width, height: inner.height };
      const from = previous.current;
      previous.current = next;
      if (!from || from.top === next.top) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.set(active, { backgroundImage: "none", color: "var(--muted-foreground)" });
        gsap.fromTo(
          indicator,
          { autoAlpha: 1, x: from.left, y: from.top, width: from.width, height: from.height },
          {
            x: next.left,
            y: next.top,
            width: next.width,
            height: next.height,
            duration: 0.42,
            ease: "power3.inOut",
            onComplete: () => {
              gsap.set(active, { clearProps: "backgroundImage,color" });
              gsap.set(indicator, { autoAlpha: 0 });
            },
          },
        );
        return () => gsap.set(active, { clearProps: "backgroundImage,color" });
      });
      return () => mm.revert();
    },
    { dependencies: [pathname], scope: root },
  );
}

export function AppSidebar({ workspace, workspaces, user }: AppSidebarProps) {
  const t = useTranslations("app");
  const base = `/app/${workspace.slug}`;
  const navRoot = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  useActiveGlide(navRoot, pill);

  return (
    <Sidebar collapsible="icon" mobileTitle={workspace.name}>
      <SidebarHeader className="gap-4 px-3 pt-5">
        <Link
          href={`${base}/dashboard`}
          aria-label={t("nav.dashboard")}
          className="flex h-8 items-center rounded-md px-2 outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          <Logo className="group-data-[collapsible=icon]:hidden" />
          <LogoMark className="hidden group-data-[collapsible=icon]:inline-flex" />
        </Link>
        <WorkspaceSwitcher current={workspace} workspaces={workspaces} />
      </SidebarHeader>
      <SidebarContent className="px-1">
        <div ref={navRoot} className="relative flex flex-1 flex-col">
          <div
            ref={pill}
            aria-hidden
            className="brand-fill pointer-events-none invisible absolute top-0 left-0 z-0 rounded-[10px]"
          />
          <SidebarGroup>
            <SidebarGroupLabel>{t("navGroups.main")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {NAV.map((item) => (
                  <NavItem key={item.key} base={base} navKey={item.key} icon={item.icon} />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup className="mt-auto">
            <SidebarGroupLabel>{t("navGroups.other")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <NavItem base={base} navKey="settings" icon={SettingsIcon} />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </div>
      </SidebarContent>
      <SidebarFooter className="p-3">
        <UserMenu user={user} profileHref={`${base}/settings/profile`} />
      </SidebarFooter>
      <SidebarRail aria-label={t("toggleSidebar")} title={t("toggleSidebar")} />
    </Sidebar>
  );
}
