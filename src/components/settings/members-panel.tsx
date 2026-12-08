"use client";

import { useState, useTransition } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { LogOutIcon, MoreHorizontalIcon, UserMinusIcon } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { initials } from "@/lib/initials";
import { isGuestEmail } from "@/lib/guest";
import { ASSIGNABLE_ROLES, canManageMember, type AssignableRole, type Role } from "@/lib/permissions";
import { leaveWorkspace, removeMember, updateMemberRole } from "@/server/member-actions";

export type MemberView = {
  id: string;
  userId: string;
  role: Role;
  name: string;
  email: string;
  image: string | null;
  joinedAt: Date;
};

type Props = {
  slug: string;
  workspaceName: string;
  members: MemberView[];
  currentUserId: string;
  actorRole: Role;
  /** Guest access: roles and membership cannot be changed. */
  guest?: boolean;
};

export function MembersPanel({ slug, workspaceName, members, currentUserId, actorRole, guest = false }: Props) {
  const t = useTranslations("app.settings.members");
  const [removing, setRemoving] = useState<MemberView | null>(null);
  const [leaving, setLeaving] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description", { count: members.length })}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {members.map((item) => (
            <MemberRow
              key={item.id}
              slug={slug}
              member={item}
              isSelf={item.userId === currentUserId}
              actorRole={actorRole}
              guest={guest}
              onRemove={() => setRemoving(item)}
            />
          ))}
        </ul>
      </CardContent>
      <CardFooter className="flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        {actorRole === "owner" ? (
          <p className="text-xs text-muted-foreground">{t("ownerHint")}</p>
        ) : (
          <Button variant="outline" onClick={() => setLeaving(true)}>
            <LogOutIcon />
            {t("leave")}
          </Button>
        )}
      </CardFooter>

      <RemoveMemberDialog
        slug={slug}
        target={removing}
        members={members}
        currentUserId={currentUserId}
        onClose={() => setRemoving(null)}
      />
      <LeaveDialog slug={slug} workspaceName={workspaceName} open={leaving} onOpenChange={setLeaving} />
    </Card>
  );
}

function MemberRow({
  slug,
  member,
  isSelf,
  actorRole,
  guest,
  onRemove,
}: {
  slug: string;
  member: MemberView;
  isSelf: boolean;
  actorRole: Role;
  guest: boolean;
  onRemove: () => void;
}) {
  const t = useTranslations("app.settings.members");
  const tRoles = useTranslations("app.roles");
  const tGuest = useTranslations("guest");
  const format = useFormatter();
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();
  const [isPending, startTransition] = useTransition();
  const manageable = !guest && !isSelf && canManageMember(actorRole, member.role);

  function changeRole(role: AssignableRole) {
    startTransition(async () => {
      const result = await updateMemberRole(slug, { memberId: member.id, role });
      if (!result.ok) {
        toast.error(errorMessage({ code: result.error }));
        return;
      }
      toast.success(t("roleChanged"));
      router.refresh();
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <Avatar className="size-9">
        {member.image ? <AvatarImage src={member.image} alt="" /> : null}
        <AvatarFallback>{initials(member.name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {member.name}
          {isSelf ? <span className="ml-1 text-muted-foreground">({t("you")})</span> : null}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {isGuestEmail(member.email) ? tGuest("account") : member.email} · {t("joined")} {format.dateTime(new Date(member.joinedAt), { dateStyle: "medium" })}
        </p>
      </div>
      <div className="flex items-center gap-1">
        {manageable ? (
          <Select value={member.role} onValueChange={(value) => changeRole(value as AssignableRole)} disabled={isPending}>
            <SelectTrigger size="sm" className="w-40" aria-label={t("roleFor", { name: member.name })}>
              {isPending ? <Spinner /> : null}
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ASSIGNABLE_ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {tRoles(role)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Badge variant={member.role === "owner" ? "yellow" : member.role === "admin" ? "blue" : "secondary"}>{tRoles(member.role)}</Badge>
        )}
        {manageable ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t("actions", { name: member.name })}>
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem variant="destructive" onSelect={onRemove}>
                <UserMinusIcon />
                {t("remove")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </li>
  );
}

function RemoveMemberDialog({
  slug,
  target,
  members,
  currentUserId,
  onClose,
}: {
  slug: string;
  target: MemberView | null;
  members: MemberView[];
  currentUserId: string;
  onClose: () => void;
}) {
  const t = useTranslations("app.settings.members");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();
  const [assignee, setAssignee] = useState(currentUserId);
  const [pending, setPending] = useState(false);
  const candidates = members.filter((item) => item.userId !== target?.userId);

  async function onConfirm(event: React.MouseEvent) {
    event.preventDefault();
    if (!target) return;
    setPending(true);
    const result = await removeMember(slug, { memberId: target.id, reassignToUserId: assignee });
    setPending(false);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    toast.success(t("removed"));
    onClose();
    router.refresh();
  }

  return (
    <AlertDialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("removeTitle", { name: target?.name ?? "" })}</AlertDialogTitle>
          <AlertDialogDescription>{t("removeText")}</AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor="reassign-to">{t("reassignLabel")}</FieldLabel>
          <Select value={assignee} onValueChange={setAssignee}>
            <SelectTrigger id="reassign-to" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {candidates.map((item) => (
                <SelectItem key={item.userId} value={item.userId}>
                  {item.name}
                  {item.userId === currentUserId ? ` (${t("you")})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{tCommon("cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={pending} onClick={onConfirm}>
            {pending ? <Spinner /> : null}
            {t("removeConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function LeaveDialog({
  slug,
  workspaceName,
  open,
  onOpenChange,
}: {
  slug: string;
  workspaceName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("app.settings.members");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();
  const [pending, setPending] = useState(false);

  async function onConfirm(event: React.MouseEvent) {
    event.preventDefault();
    setPending(true);
    const result = await leaveWorkspace(slug);
    if (!result.ok) {
      setPending(false);
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    toast.success(t("left"));
    router.replace(`/${locale}/app`);
    router.refresh();
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("leaveTitle", { name: workspaceName })}</AlertDialogTitle>
          <AlertDialogDescription>{t("leaveText")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{tCommon("cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={pending} onClick={onConfirm}>
            {pending ? <Spinner /> : null}
            {t("leaveConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
