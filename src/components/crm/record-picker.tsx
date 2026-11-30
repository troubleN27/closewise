"use client";

import { useEffect, useState } from "react";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import type { ActionResult } from "@/lib/access";

export type PickerOption = { id: string; name: string };

export type RecordPickerProps<T extends PickerOption> = {
  id?: string;
  value: T | PickerOption | null;
  onChange: (value: T | null) => void;
  /** Text of the "nothing selected" item (e.g. "No company" or "All companies"). */
  emptyLabel: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

type Props<T extends PickerOption> = RecordPickerProps<T> & {
  search: (query: string) => Promise<ActionResult<T[]>>;
  searchPlaceholder: string;
  notFound: string;
  /** Secondary line of an option (e.g. the contact's company). */
  hint?: (option: T) => string | null;
};

/** Searchable record combobox; options come from the server (debounced). */
export function RecordPicker<T extends PickerOption>({
  id,
  value,
  onChange,
  emptyLabel,
  disabled,
  className,
  search,
  searchPlaceholder,
  notFound,
  hint,
  ...rest
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      const result = await search(query);
      if (!cancelled) {
        setOptions(result.ok ? result.data : []);
        setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, search]);

  function select(option: T | null) {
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
          <CommandInput placeholder={searchPlaceholder} value={query} onValueChange={setQuery} />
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
                  {options.map((option) => {
                    const secondary = hint?.(option);
                    return (
                      <CommandItem key={option.id} value={option.id} onSelect={() => select(option)}>
                        <CheckIcon className={cn(value?.id === option.id ? "opacity-100" : "opacity-0")} aria-hidden />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate">{option.name}</span>
                          {secondary ? <span className="truncate text-xs text-muted-foreground">{secondary}</span> : null}
                        </span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
                {options.length === 0 && query.trim() ? (
                  <p className="px-3 pb-3 text-center text-sm text-muted-foreground">{notFound}</p>
                ) : null}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
