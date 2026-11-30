"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { findCompanyOptions } from "@/server/contact-actions";

export type CompanyOption = { id: string; name: string };

type Props = {
  slug: string;
  id?: string;
  value: CompanyOption | null;
  onChange: (value: CompanyOption | null) => void;
  /** Text of the "nothing selected" item (e.g. "No company" or "All companies"). */
  emptyLabel: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

/** Searchable company combobox; options come from the server (debounced). */
export function CompanyPicker({ slug, id, value, onChange, emptyLabel, disabled, className, ...rest }: Props) {
  const t = useTranslations("app.picker");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<CompanyOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      const result = await findCompanyOptions(slug, query);
      if (!cancelled) {
        setOptions(result.ok ? result.data : []);
        setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, slug]);

  function select(option: CompanyOption | null) {
    onChange(option);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={rest["aria-label"]}
          disabled={disabled}
          className={cn("w-full justify-between font-normal", !value && "text-muted-foreground", className)}
        >
          <span className="truncate">{value ? value.name : emptyLabel}</span>
          <ChevronsUpDownIcon className="opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-60 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder={t("companySearch")} value={query} onValueChange={setQuery} />
          <CommandList>
            {loading ? (
              <div className="flex justify-center py-4">
                <Spinner />
              </div>
            ) : (
              <>
                <CommandGroup>
                  <CommandItem value="__none__" onSelect={() => select(null)}>
                    <CheckIcon className={cn(value ? "opacity-0" : "opacity-100")} aria-hidden />
                    {emptyLabel}
                  </CommandItem>
                  {options.map((option) => (
                    <CommandItem key={option.id} value={option.id} onSelect={() => select(option)}>
                      <CheckIcon className={cn(value?.id === option.id ? "opacity-100" : "opacity-0")} aria-hidden />
                      <span className="truncate">{option.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
                {options.length === 0 && query.trim() ? (
                  <p className="px-3 pb-3 text-center text-sm text-muted-foreground">{t("noCompanies")}</p>
                ) : null}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
