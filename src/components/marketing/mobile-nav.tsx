"use client";

import { useState } from "react";
import { MenuIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type NavLink = { href: string; label: string; primary?: boolean };

/** Site menu for phones: links and the sign-in/sign-up actions in a side sheet. */
export function MobileNav({ title, links, actions }: { title: string; links: NavLink[]; actions: NavLink[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="md:hidden" aria-label={title}>
          <MenuIcon />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-72">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <nav className="grid gap-1 px-4">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-3 text-lg font-semibold tracking-[-0.01em] transition-colors hover:bg-white/[0.05]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 grid gap-2 px-4">
          {actions.map((action) => (
            <Button key={action.href} asChild variant={action.primary ? "default" : "outline"} size="lg">
              <Link href={action.href} onClick={() => setOpen(false)}>
                {action.label}
              </Link>
            </Button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
