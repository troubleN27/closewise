"use client";

import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type MemberOption = { userId: string; name: string };

const NONE = "__none__";

type Props = {
  id?: string;
  members: MemberOption[];
  currentUserId: string;
  value: string | null;
  onChange: (value: string | null) => void;
  /** Label for the empty choice; omit to require an owner. */
  emptyLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

/** Picks a workspace member (owner of a record, filter by owner). */
export function OwnerSelect({
  id,
  members,
  currentUserId,
  value,
  onChange,
  emptyLabel,
  placeholder,
  disabled,
  className,
  ...rest
}: Props) {
  const t = useTranslations("app.picker");
  return (
    <Select
      value={value ?? (emptyLabel ? NONE : undefined)}
      onValueChange={(next) => onChange(next === NONE ? null : next)}
      disabled={disabled}
    >
      <SelectTrigger id={id} className={className ?? "w-full"} aria-label={rest["aria-label"]}>
        <SelectValue placeholder={placeholder ?? t("ownerPlaceholder")} />
      </SelectTrigger>
      <SelectContent>
        {emptyLabel ? <SelectItem value={NONE}>{emptyLabel}</SelectItem> : null}
        {members.map((member) => (
          <SelectItem key={member.userId} value={member.userId}>
            {member.userId === currentUserId ? t("me", { name: member.name }) : member.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
