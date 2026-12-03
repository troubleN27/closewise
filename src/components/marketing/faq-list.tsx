"use client";

import { Accordion } from "radix-ui";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Faq = { q: string; a: string };

/** Number colors follow the tone order (SPEC §10). */
const NUMBER_TONES = ["text-tone-yellow", "text-tone-blue", "text-tone-red", "text-tone-purple"];

/**
 * Pricing FAQ: one answer open at a time; the answer slides open and closed smoothly
 * (height animation from Radix, instant with reduced motion).
 */
export function FaqList({ items }: { items: Faq[] }) {
  return (
    <Accordion.Root type="single" collapsible className="grid gap-2.5">
      {items.map((item, index) => (
        <Accordion.Item
          key={item.q}
          value={String(index)}
          className="group rounded-2xl bg-surface px-5 ring-1 ring-white/[0.07] transition-colors duration-300 data-[state=open]:bg-surface-2 data-[state=open]:ring-white/[0.14]"
        >
          <Accordion.Header>
            <Accordion.Trigger className="flex w-full cursor-pointer items-center gap-4 rounded-sm py-4 text-left font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <span className={cn("w-6 shrink-0 text-sm font-bold tabular-nums", NUMBER_TONES[index % NUMBER_TONES.length])}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="flex-1">{item.q}</span>
              <ChevronDownIcon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180"
              />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="overflow-hidden [--tw-duration:300ms] data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down motion-reduce:animate-none">
            <p className="pb-5 pl-10 text-muted-foreground">{item.a}</p>
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
