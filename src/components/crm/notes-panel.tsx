"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/crm/confirm-dialog";
import { LocalDate } from "@/components/crm/local-date";
import { useRouter } from "@/i18n/navigation";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { initials } from "@/lib/initials";
import type { NoteParent } from "@/lib/validations/crm";
import { addNote, deleteNote, updateNote } from "@/server/note-actions";

export type NoteView = {
  id: string;
  body: string;
  authorId: string | null;
  authorName: string | null;
  authorImage: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type Props = {
  slug: string;
  entityType: NoteParent;
  entityId: string;
  notes: NoteView[];
  currentUserId: string;
  /** Admins and the owner manage anyone's notes (SPEC §4.2). */
  canManageOthers: boolean;
};

/** Notes of a contact, company or deal: add, edit and delete (PRD §8.5). */
export function NotesPanel({ slug, entityType, entityId, notes, currentUserId, canManageOthers }: Props) {
  const t = useTranslations("app.notes");
  const errorMessage = useAuthErrorMessage();
  const router = useRouter();
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setPending(true);
    const result = await addNote(slug, { entityType, entityId, body });
    setPending(false);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    setBody("");
    toast.success(t("added"));
    router.refresh();
  }

  return (
    <div className="grid gap-4">
      <form onSubmit={submit} className="grid gap-2">
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          maxLength={5000}
          rows={3}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) event.currentTarget.form?.requestSubmit();
          }}
        />
        <div className="flex justify-end">
          <Button type="submit" disabled={pending || !body.trim()}>
            {pending ? <Spinner /> : null}
            {t("add")}
          </Button>
        </div>
      </form>
      {notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="grid gap-3">
          {notes.map((note) => (
            <NoteItem
              key={note.id}
              slug={slug}
              note={note}
              canManage={note.authorId === currentUserId || canManageOthers}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function NoteItem({ slug, note, canManage }: { slug: string; note: NoteView; canManage: boolean }) {
  const t = useTranslations("app.notes");
  const tCommon = useTranslations("common");
  const tTable = useTranslations("app.table");
  const errorMessage = useAuthErrorMessage();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.body);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const edited = note.updatedAt.getTime() - note.createdAt.getTime() > 1000;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    setSaving(true);
    const result = await updateNote(slug, { id: note.id, body: draft });
    setSaving(false);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    setEditing(false);
    toast.success(t("saved"));
    router.refresh();
  }

  async function remove() {
    const result = await deleteNote(slug, note.id);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return false;
    }
    toast.success(t("deleted"));
    router.refresh();
    return true;
  }

  const author = note.authorName ?? t("unknownAuthor");

  return (
    <li className="rounded-xl bg-surface-2 p-4 ring-1 ring-white/[0.06]">
      <div className="flex items-start gap-2">
        <Avatar className="size-7">
          {note.authorImage ? <AvatarImage src={note.authorImage} alt="" /> : null}
          <AvatarFallback className="text-xs">{initials(author)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-medium">{author}</span>{" "}
            <span className="text-xs text-muted-foreground">
              <LocalDate value={note.createdAt} options={{ dateStyle: "medium", timeStyle: "short" }} />
              {edited ? ` · ${t("edited")}` : ""}
            </span>
          </p>
          {editing ? (
            <form onSubmit={save} className="mt-2 grid gap-2">
              <Textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={5000} rows={3} aria-label={t("placeholder")} autoFocus />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => { setEditing(false); setDraft(note.body); }}>
                  {tCommon("cancel")}
                </Button>
                <Button type="submit" size="sm" disabled={saving || !draft.trim()}>
                  {saving ? <Spinner /> : null}
                  {tCommon("save")}
                </Button>
              </div>
            </form>
          ) : (
            <p className="mt-1 text-sm break-words whitespace-pre-wrap">{note.body}</p>
          )}
        </div>
        {canManage && !editing ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={t("actions")}>
                <MoreHorizontalIcon aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setEditing(true)}>
                <PencilIcon aria-hidden />
                {tTable("edit")}
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                <Trash2Icon aria-hidden />
                {tTable("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteTitle")}
        description={t("deleteText")}
        confirmLabel={tTable("delete")}
        onConfirm={remove}
      />
    </li>
  );
}
