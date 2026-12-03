import type { StaticImageData } from "next/image";
import enContactsContent from "../../public/screenshots/en-contacts-content.png";
import enDashboardContent from "../../public/screenshots/en-dashboard-content.png";
import enDealContent from "../../public/screenshots/en-deal-content.png";
import enDeals from "../../public/screenshots/en-deals.png";
import enMembersContent from "../../public/screenshots/en-members-content.png";
import enTasksContent from "../../public/screenshots/en-tasks-content.png";
import ruContactsContent from "../../public/screenshots/ru-contacts-content.png";
import ruDashboardContent from "../../public/screenshots/ru-dashboard-content.png";
import ruDealContent from "../../public/screenshots/ru-deal-content.png";
import ruDeals from "../../public/screenshots/ru-deals.png";
import ruMembersContent from "../../public/screenshots/ru-members-content.png";
import ruTasksContent from "../../public/screenshots/ru-tasks-content.png";

/**
 * Site screenshots (`npm run screenshots`) as static imports: Next.js puts a content hash in
 * each URL and reads the size from the file, so a re-shot image is never served from a cache
 * of the old one.
 */
export const SCREENSHOT_IMAGES = {
  "en-contacts-content": enContactsContent,
  "en-dashboard-content": enDashboardContent,
  "en-deal-content": enDealContent,
  "en-deals": enDeals,
  "en-members-content": enMembersContent,
  "en-tasks-content": enTasksContent,
  "ru-contacts-content": ruContactsContent,
  "ru-dashboard-content": ruDashboardContent,
  "ru-deal-content": ruDealContent,
  "ru-deals": ruDeals,
  "ru-members-content": ruMembersContent,
  "ru-tasks-content": ruTasksContent,
} satisfies Record<string, StaticImageData>;
