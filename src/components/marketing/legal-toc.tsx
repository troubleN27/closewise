"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Sticky table of contents of a legal page; the section being read is highlighted.
 * Sections are `#section-1`, `#section-2`, …
 */
export function LegalToc({ titles, label }: { titles: string[]; label: string }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const sections = titles.map((_, i) => document.getElementById(`section-${i + 1}`)).filter((el): el is HTMLElement => Boolean(el));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number(entry.target.id.replace("section-", "")) - 1);
        }
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [titles]);

  return (
    <nav aria-label={label} className="lg:sticky lg:top-28">
      <ol className="grid gap-0.5 border-l border-white/[0.08]">
        {titles.map((title, index) => (
          <li key={title}>
            <a
              href={`#section-${index + 1}`}
              aria-current={index === active ? "true" : undefined}
              className={cn(
                "-ml-px flex gap-3 border-l-2 py-1.5 pl-4 text-sm transition-colors duration-200 outline-none focus-visible:text-foreground",
                index === active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="w-5 shrink-0 tabular-nums opacity-70">{String(index + 1).padStart(2, "0")}</span>
              {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
