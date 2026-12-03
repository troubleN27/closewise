"use client";

import { useEffect } from "react";
import { Link, usePathname } from "@/i18n/navigation";

/** Logo link: on the home page it glides back to the top instead of reloading the page. */
export function HomeLink({ children, className, label }: { children: React.ReactNode; className?: string; label: string }) {
  const pathname = usePathname();
  return (
    <Link
      href="/"
      aria-label={label}
      className={className}
      onClick={(event) => {
        if (pathname !== "/") return;
        event.preventDefault();
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
      }}
    >
      {children}
    </Link>
  );
}

/**
 * After a reload the site opens at the top, not where the browser left it: the entrances are
 * designed to be seen from the first screen down.
 */
export function ScrollTopOnLoad() {
  useEffect(() => {
    if (!("scrollRestoration" in history)) return;
    history.scrollRestoration = "manual";
    if (!window.location.hash) window.scrollTo(0, 0);
    // Only for the site pages: the app keeps the browser's Back/Forward scroll restoration.
    return () => {
      history.scrollRestoration = "auto";
    };
  }, []);
  return null;
}
