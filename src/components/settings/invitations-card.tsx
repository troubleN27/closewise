"use client";

import { GuestLocked } from "@/components/app/guest-locked";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { CopyIcon, MailIcon, UserPlusIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { FormField } from "@/components/auth/form-field";
import { useActionError } from "@/components/billing/upgrade-dialog";
import { ASSIGNABLE_ROLES, type Role } from "@/lib/permissions";
import { inviteMemberSchema, type InviteMemberInput } from "@/lib/validations/settings";
import { cancelInvitation, inviteMember } from "@/server/member-actions";

export type InvitationView = { id: string; email: string; role: Role; expiresAt: Date; link: string };

async function copyLink(link: string, message: string) {
  try {
    await navigator.clipboard.writeText(link);
    toast.success(message);
  } catch {
    toast.message(link);
  }
}

export function InvitationsCard({
  slug,
  invitations,
  guest = false,
}: {
  slug: string;
  invitations: InvitationView[];
  /** Guest access: invitations (and their emails) are closed. */
  guest?: boolean;
}) {
  const t = useTranslations("app.settings.invitations");

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        <CardAction>
          {guest ? (
            <GuestLocked>
              <Button size="sm" disabled>
                <UserPlusIcon />
                {t("invite")}
              </Button>
            </GuestLocked>
          ) : (
            <InviteDialog slug={slug} />
          )}
        </CardAction>
      </CardHeader>
      <CardContent>
        {invitations.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/12 p-5 text-center text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="divide-y">
            {invitations.map((item) => (
              <InvitationRow key={item.id} slug={slug} invitation={item} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function InvitationRow({ slug, invitation }: { slug: string; invitation: InvitationView }) {
  const t = useTranslations("app.settings.invitations");
  const tRoles = useTranslations("app.roles");
  const format = useFormatter();
  const router = useRouter();
  const showError = useActionError();
  const [isPending, startTransition] = useTransition();

  function onCancel() {
    startTransition(async () => {
      const result = await cancelInvitation(slug, invitation.id);
      if (!result.ok) {
        showError(result);
        return;
      }
      toast.success(t("canceled"));
      router.refresh();
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-muted-foreground ring-1 ring-white/10" aria-hidden>
        <MailIcon className="size-4 text-muted-foreground" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{invitation.email}</p>
        <p className="text-xs text-muted-foreground">
          {t("expires", { date: format.dateTime(new Date(invitation.expiresAt), { dateStyle: "medium" }) })}
        </p>
      </div>
      <Badge variant={invitation.role === "admin" ? "blue" : "secondary"}>{tRoles(invitation.role)}</Badge>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("copyFor", { email: invitation.email })}
          onClick={() => copyLink(invitation.link, t("copied"))}
        >
          <CopyIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("cancelFor", { email: invitation.email })}
          disabled={isPending}
          onClick={onCancel}
        >
          {isPending ? <Spinner /> : <XIcon />}
        </Button>
      </div>
    </li>
  );
}

function InviteDialog({ slug }: { slug: string }) {
  const t = useTranslations("app.settings.invitations");
  const tRoles = useTranslations("app.roles");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const showError = useActionError();
  const [open, setOpen] = useState(false);

  const form = useForm<InviteMemberInput>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: "", role: "member" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: InviteMemberInput) {
    const result = await inviteMember(slug, values);
    if (!result.ok) {
      showError(result);
      return;
    }
    toast.success(t("sent", { email: values.email }), {
      action: { label: t("copy"), onClick: () => copyLink(result.data.link, t("copied")) },
    });
    form.reset();
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) form.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">
          <UserPlusIcon />
          {t("invite")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{t("inviteTitle")}</DialogTitle>
            <DialogDescription>{t("inviteText")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <FormField
              id="invite-email"
              type="email"
              autoComplete="off"
              label={t("email")}
              placeholder="colleague@company.com"
              error={errors.email}
              {...form.register("email")}
            />
            <Field>
              <FieldLabel htmlFor="invite-role">{t("role")}</FieldLabel>
              <Controller
                control={form.control}
                name="role"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="invite-role" className="w-full">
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
                )}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Spinner /> : null}
              {t("send")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
