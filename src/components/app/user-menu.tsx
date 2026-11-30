"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { ChevronsUpDownIcon, CircleUserIcon, LogOutIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { initials } from "@/lib/initials";

export function UserMenu({
  user,
  profileHref,
}: {
  user: { name: string; email: string; image: string | null };
  profileHref: string;
}) {
  const t = useTranslations("common");
  const tApp = useTranslations("app");
  const locale = useLocale();
  const router = useRouter();
  const { isMobile, setOpenMobile } = useSidebar();

  async function signOut() {
    await authClient.signOut();
    router.push(`/${locale}/sign-in`);
    router.refresh();
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" aria-label={tApp("userMenu.open")} className="data-[state=open]:bg-sidebar-accent">
              <Avatar className="size-8 rounded-md">
                {user.image ? <AvatarImage src={user.image} alt="" /> : null}
                <AvatarFallback className="rounded-md">{initials(user.name)}</AvatarFallback>
              </Avatar>
              <span className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-medium">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
              </span>
              <ChevronsUpDownIcon className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-56" side={isMobile ? "top" : "right"} align="end">
            <DropdownMenuLabel className="font-normal">
              <span className="block truncate text-sm font-medium">{user.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={profileHref} onClick={() => setOpenMobile(false)}>
                <CircleUserIcon />
                {tApp("userMenu.profile")}
              </Link>
            </DropdownMenuItem>
            <div className="flex items-center justify-between gap-3 px-2 py-1.5 text-sm">
              <span className="text-muted-foreground">{t("language")}</span>
              <LocaleSwitcher persist />
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={signOut}>
              <LogOutIcon />
              {t("signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
