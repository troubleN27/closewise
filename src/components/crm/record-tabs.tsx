"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type RecordTab = { id: "overview" | "deals" | "tasks" | "notes" | "activity"; count?: number; content: ReactNode };

/** Card tabs (SPEC §6.2): Overview, Deals, Tasks, Notes, Activity. */
export function RecordTabs({ tabs }: { tabs: RecordTab[] }) {
  const t = useTranslations("app.card.tabs");
  return (
    <Tabs defaultValue="overview" className="gap-4">
      <div className="-mx-4 overflow-x-auto overflow-y-hidden px-4 py-0.5 sm:mx-0 sm:px-0">
        <TabsList>
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              {t(tab.id)}
              {tab.count ? <span className="ml-1 text-xs text-muted-foreground tabular-nums">{tab.count}</span> : null}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((tab) => (
        <TabsContent key={tab.id} value={tab.id}>
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
