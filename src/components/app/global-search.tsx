"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Building2Icon, KanbanSquareIcon, SearchIcon, UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useSidebar } from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import { TASK_ICONS } from "@/components/crm/task-list";
import { TASK_TONE, TONE_TEXT } from "@/lib/tones";
import { useMoney } from "@/components/kanban/deal-card";
import { useRouter } from "@/i18n/navigation";
import type { TaskType } from "@/lib/crm-constants";
import type { SearchResults } from "@/server/search";
import { search } from "@/server/search-actions";

const noopSubscribe = () => () => {};

/** Window event the header search pill fires; the single palette in the workspace layout listens. */
const OPEN_EVENT = "closewise:open-search";

export function openGlobalSearch() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/** Search pill for page headers (reference: "Search for anything"). Icon-only on phones. */
export function SearchPill() {
  const t = useTranslations("app.search");
  const isMac = useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
  return (
    <>
      <Button variant="ghost" size="icon" className="md:hidden" aria-label={t("open")} onClick={openGlobalSearch}>
        <SearchIcon />
      </Button>
      <button
        type="button"
        onClick={openGlobalSearch}
        className="group/search hidden h-9 w-60 items-center gap-2.5 rounded-full bg-surface-2 pr-1.5 pl-3.5 text-sm text-muted-foreground ring-1 ring-white/10 transition-[box-shadow,color,background-color] duration-200 outline-none hover:bg-surface-3 hover:text-foreground hover:ring-white/18 focus-visible:ring-2 focus-visible:ring-ring md:flex lg:w-72"
      >
        <SearchIcon className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate text-left">{t("open")}</span>
        <kbd className="rounded-full bg-white/[0.06] px-2 py-0.5 font-sans text-[0.6875rem] text-muted-foreground">
          {isMac ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>
    </>
  );
}

const EMPTY: SearchResults = { contacts: [], companies: [], deals: [], tasks: [] };

/** Command palette (SPEC §6.5): Ctrl/⌘+K, 250 ms debounce, keyboard navigation. */
export function GlobalSearch({ slug }: { slug: string }) {
  const t = useTranslations("app.search");
  const tStatus = useTranslations("app.card.dealStatus");
  const router = useRouter();
  const money = useMoney();
  const { setOpenMobile } = useSidebar();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const text = query.trim();
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!text) {
        setResults(EMPTY);
        setLoading(false);
        return;
      }
      setLoading(true);
      const result = await search(slug, text);
      if (!cancelled) {
        setResults(result.ok ? result.data : EMPTY);
        setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, slug]);

  function go(href: string) {
    setOpen(false);
    setOpenMobile(false);
    setQuery("");
    router.push(href);
  }

  const base = `/app/${slug}`;
  const total = results.contacts.length + results.companies.length + results.deals.length + results.tasks.length;

  return (
    <>
      <CommandDialog open={open} onOpenChange={setOpen} title={t("title")} description={t("description")}>
        <Command shouldFilter={false}>
          <CommandInput placeholder={t("placeholder")} value={query} onValueChange={setQuery} />
          <CommandList>
            {loading ? (
              <div className="flex justify-center py-6" role="status" aria-label={t("loading")}>
                <Spinner />
              </div>
            ) : query.trim() && total === 0 ? (
              <CommandEmpty>{t("nothing")}</CommandEmpty>
            ) : !query.trim() ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t("hint")}</p>
            ) : null}
            {!loading && results.contacts.length > 0 ? (
              <CommandGroup heading={t("groups.contacts")}>
                {results.contacts.map((row) => (
                  <CommandItem key={row.id} value={`contact-${row.id}`} onSelect={() => go(`${base}/contacts/${row.id}`)}>
                    <UserIcon aria-hidden />
                    <span className="truncate">{row.name}</span>
                    <span className="ml-auto truncate text-xs text-muted-foreground">{row.companyName ?? row.email}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {!loading && results.companies.length > 0 ? (
              <CommandGroup heading={t("groups.companies")}>
                {results.companies.map((row) => (
                  <CommandItem key={row.id} value={`company-${row.id}`} onSelect={() => go(`${base}/companies/${row.id}`)}>
                    <Building2Icon aria-hidden />
                    <span className="truncate">{row.name}</span>
                    {row.industry ? <span className="ml-auto truncate text-xs text-muted-foreground">{row.industry}</span> : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {!loading && results.deals.length > 0 ? (
              <CommandGroup heading={t("groups.deals")}>
                {results.deals.map((row) => (
                  <CommandItem key={row.id} value={`deal-${row.id}`} onSelect={() => go(`${base}/deals/${row.id}`)}>
                    <KanbanSquareIcon aria-hidden />
                    <span className="truncate">{row.title}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
                      {row.status === "open" ? money(row.amount, row.currency) : tStatus(row.status)}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {!loading && results.tasks.length > 0 ? (
              <CommandGroup heading={t("groups.tasks")}>
                {results.tasks.map((row) => {
                  const Icon = TASK_ICONS[row.type as TaskType];
                  return (
                    <CommandItem key={row.id} value={`task-${row.id}`} onSelect={() => go(`${base}/tasks?assignee=all&task=${row.id}`)}>
                      <Icon aria-hidden className={TONE_TEXT[TASK_TONE[row.type as TaskType] ?? "orange"]} />
                      <span className={row.completedAt ? "truncate text-muted-foreground line-through" : "truncate"}>{row.title}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
