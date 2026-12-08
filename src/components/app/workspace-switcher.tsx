"use client";

import { useTranslations } from "next-intl";
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { GuestLocked } from "@/components/app/guest-locked";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";

export type SwitcherWorkspace = { id: string; name: string; slug: string; logo: string | null; role: string };

function WorkspaceAvatar({ workspace }: { workspace: SwitcherWorkspace }) {
  if (workspace.logo) {
    // eslint-disable-next-line @next/next/no-img-element -- user-uploaded logo of unknown host
    return <img src={workspace.logo} alt="" className="size-8 shrink-0 rounded-lg object-cover" />;
  }
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-sm font-bold text-primary ring-1 ring-white/10"
    >
      {workspace.name.trim().charAt(0).toUpperCase() || "C"}
    </span>
  );
}

export function WorkspaceSwitcher({
  current,
  workspaces,
}: {
  current: SwitcherWorkspace & { plan: string; isGuest?: boolean };
  workspaces: SwitcherWorkspace[];
}) {
  const t = useTranslations("app");
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              variant="outline"
              aria-label={t("workspaces.switch")}
              className="h-13 rounded-xl px-2.5 text-foreground group-data-[collapsible=icon]:shadow-none data-[state=open]:bg-surface-3"
            >
              <WorkspaceAvatar workspace={current} />
              <span className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-semibold">{current.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {current.plan === "pro" ? (
                    <span className="brand-fill mr-1 rounded px-1 text-[0.625rem] font-bold text-black">{t("plan.pro")}</span>
                  ) : (
                    <>{t("plan.free")} · </>
                  )}
                  {t(`roles.${roleKey(current.role)}`)}
                </span>
              </span>
              <ChevronsUpDownIcon className="ml-auto text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-60"
            side={isMobile ? "bottom" : "right"}
            align="start"
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">{t("workspaces.label")}</DropdownMenuLabel>
            {workspaces.map((workspace) => (
              <DropdownMenuItem key={workspace.id} asChild>
                <Link href={`/app/${workspace.slug}/dashboard`} onClick={() => setOpenMobile(false)}>
                  <WorkspaceAvatar workspace={workspace} />
                  <span className="truncate">{workspace.name}</span>
                  {workspace.id === current.id ? <CheckIcon className="ml-auto" aria-hidden /> : null}
                </Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {current.isGuest ? (
              <GuestLocked className="w-full">
                <DropdownMenuItem disabled className="w-full">
                  <PlusIcon />
                  {t("workspaces.create")}
                </DropdownMenuItem>
              </GuestLocked>
            ) : (
              <DropdownMenuItem asChild>
                <Link href="/onboarding?new=1">
                  <PlusIcon />
                  {t("workspaces.create")}
                </Link>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function roleKey(role: string): "owner" | "admin" | "member" {
  return role === "owner" || role === "admin" ? role : "member";
}
