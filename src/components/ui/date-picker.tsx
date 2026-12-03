"use client";

import { useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { CalendarIcon, XIcon } from "lucide-react";
import { enUS, ru } from "react-day-picker/locale";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** "2026-12-03" ⇄ a local Date (the calendar works in local days). */
function toDate(value: string | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

type DatePickerProps = {
  id?: string;
  /** Date as "YYYY-MM-DD", or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  /** Bounds as "YYYY-MM-DD". */
  min?: string;
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
};

/**
 * Date field in the app's look: a field-like button that opens the themed calendar in a popover.
 * Same value format as a native date input, so forms and filters keep their logic.
 */
export function DatePicker({ id, value, onChange, min, max, placeholder, disabled, className, ...aria }: DatePickerProps) {
  const t = useTranslations("common.datePicker");
  const format = useFormatter();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const selected = toDate(value);
  const from = toDate(min);
  const to = toDate(max);
  // Formatted in UTC from the plain date, so the shown day never shifts with the time zone.
  const label = selected ? format.dateTime(new Date(`${value}T00:00:00Z`), { dateStyle: "medium", timeZone: "UTC" }) : null;

  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={aria["aria-label"] ? `${aria["aria-label"]}${label ? `: ${label}` : ""}` : undefined}
            data-invalid={aria["aria-invalid"] || undefined}
            className={cn(
              "flex h-9 w-full min-w-0 items-center gap-2 rounded-[10px] border border-input bg-surface-2 px-3 text-left text-base transition-[border-color,box-shadow,background-color] duration-200 outline-none hover:border-white/16 focus-visible:border-primary/70 focus-visible:ring-3 focus-visible:ring-primary/15 disabled:pointer-events-none disabled:opacity-55 data-invalid:border-destructive/60 data-invalid:ring-3 data-invalid:ring-destructive/20 data-[state=open]:border-primary/70 data-[state=open]:ring-3 data-[state=open]:ring-primary/15 md:text-sm",
              value && "pr-8",
            )}
          >
            <CalendarIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className={cn("min-w-0 flex-1 truncate tabular-nums", !label && "text-muted-foreground")}>
              {label ?? placeholder ?? t("placeholder")}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-2">
          <Calendar
            mode="single"
            locale={locale === "en" ? enUS : ru}
            selected={selected}
            defaultMonth={selected ?? to ?? from}
            disabled={[...(from ? [{ before: from }] : []), ...(to ? [{ after: to }] : [])]}
            onSelect={(date) => {
              // A click on the chosen day would unselect it; keep it (the cross clears the field).
              if (date) onChange(toValue(date));
              setOpen(false);
            }}
            autoFocus
          />
        </PopoverContent>
      </Popover>
      {value && !disabled ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={t("clear")}
          className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-white/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <XIcon className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/** Default time when a date is picked before a time (the start of a working day). */
const DEFAULT_TIME = "09:00";

/**
 * Date and time (task due date): the themed date picker plus a time field.
 * Value as "YYYY-MM-DDTHH:mm" — the format of a native datetime-local input.
 */
export function DateTimePicker({
  id,
  value,
  onChange,
  disabled,
  "aria-invalid": invalid,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  "aria-invalid"?: boolean;
}) {
  const t = useTranslations("common.datePicker");
  const [date = "", time = ""] = value ? value.split("T") : [];

  return (
    <div className="flex gap-2">
      <DatePicker
        id={id}
        value={date}
        disabled={disabled}
        aria-invalid={invalid}
        onChange={(next) => onChange(next ? `${next}T${time || DEFAULT_TIME}` : "")}
        className="min-w-0 flex-1"
      />
      <Input
        type="time"
        value={time.slice(0, 5)}
        disabled={disabled || !date}
        aria-label={t("time")}
        aria-invalid={invalid}
        onChange={(event) => date && onChange(`${date}T${event.target.value || DEFAULT_TIME}`)}
        className="w-[6.5rem] shrink-0 tabular-nums [&::-webkit-calendar-picker-indicator]:opacity-50 [&::-webkit-calendar-picker-indicator]:invert"
      />
    </div>
  );
}
