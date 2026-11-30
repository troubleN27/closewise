"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CompanySheet, type EditableCompany } from "@/components/crm/company-sheet";
import { ConfirmDialog } from "@/components/crm/confirm-dialog";
import { ContactSheet, type EditableContact } from "@/components/crm/contact-sheet";
import type { CompanyOption } from "@/components/crm/company-picker";
import type { MemberOption } from "@/components/crm/owner-select";
import { useRouter } from "@/i18n/navigation";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { deleteCompanies } from "@/server/company-actions";
import { deleteContacts } from "@/server/contact-actions";

type Common = { slug: string; members: MemberOption[]; currentUserId: string; canDelete: boolean };

function useDelete(run: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string, backTo: string) {
  const errorMessage = useAuthErrorMessage();
  const router = useRouter();
  return async () => {
    const result = await run();
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return false;
    }
    toast.success(success);
    router.replace(backTo);
    return true;
  };
}

export function ContactCardActions({ slug, members, currentUserId, canDelete, contact }: Common & { contact: EditableContact }) {
  const t = useTranslations("app.contacts");
  const tTable = useTranslations("app.table");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const name = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
  const onDelete = useDelete(() => deleteContacts(slug, [contact.id]), t("deletedOne"), `/app/${slug}/contacts`);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
        <PencilIcon aria-hidden />
        <span className="hidden sm:inline">{tTable("edit")}</span>
        <span className="sr-only sm:hidden">{tTable("edit")}</span>
      </Button>
      {canDelete ? (
        <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleting(true)}>
          <Trash2Icon aria-hidden />
          <span className="sr-only">{tTable("delete")}</span>
        </Button>
      ) : null}
      <ContactSheet slug={slug} open={editing} onOpenChange={setEditing} contact={contact} members={members} currentUserId={currentUserId} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteOne.title", { name })}
        description={t("deleteOne.text")}
        confirmLabel={tTable("delete")}
        onConfirm={onDelete}
      />
    </>
  );
}

export function CompanyCardActions({ slug, members, currentUserId, canDelete, company }: Common & { company: EditableCompany }) {
  const t = useTranslations("app.companies");
  const tTable = useTranslations("app.table");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const onDelete = useDelete(() => deleteCompanies(slug, [company.id]), t("deletedOne"), `/app/${slug}/companies`);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
        <PencilIcon aria-hidden />
        <span className="hidden sm:inline">{tTable("edit")}</span>
        <span className="sr-only sm:hidden">{tTable("edit")}</span>
      </Button>
      {canDelete ? (
        <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleting(true)}>
          <Trash2Icon aria-hidden />
          <span className="sr-only">{tTable("delete")}</span>
        </Button>
      ) : null}
      <CompanySheet slug={slug} open={editing} onOpenChange={setEditing} company={company} members={members} currentUserId={currentUserId} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteOne.title", { name: company.name })}
        description={t("deleteOne.text")}
        confirmLabel={tTable("delete")}
        onConfirm={onDelete}
      />
    </>
  );
}

/** "New contact" prefilled with the company (company card, "People"). */
export function AddCompanyContactButton({
  slug,
  members,
  currentUserId,
  company,
}: Omit<Common, "canDelete"> & { company: CompanyOption }) {
  const t = useTranslations("app.contacts");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <PlusIcon aria-hidden />
        {t("new")}
      </Button>
      <ContactSheet
        slug={slug}
        open={open}
        onOpenChange={setOpen}
        members={members}
        currentUserId={currentUserId}
        defaultCompany={company}
      />
    </>
  );
}
