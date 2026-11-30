/**
 * "Start with sample data" (SPEC §5): a plausible workspace in the user's language —
 * 8 companies, 25 contacts, 18 deals (4 won and 2 lost over the last 3 months), 20 tasks
 * and 15 notes, plus the activity feed the dashboard needs. Pure and deterministic: the
 * caller passes `now` and the ids; every row is marked `is_sample`.
 */
import type { activities, companies, contacts, deals, notes, tasks } from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import type { CompanySize, ContactSource, LostReason, TaskType } from "@/lib/crm-constants";
import { POSITION_STEP } from "@/lib/position";

type CompanyRow = typeof companies.$inferInsert;
type ContactRow = typeof contacts.$inferInsert;
type DealRow = typeof deals.$inferInsert;
type TaskRow = typeof tasks.$inferInsert;
type NoteRow = typeof notes.$inferInsert;
type ActivityRow = typeof activities.$inferInsert;

export type SampleDataInput = {
  organizationId: string;
  userId: string;
  locale: Locale;
  currency: string;
  pipelineId: string;
  /** Stages of the default pipeline, in board order. */
  stages: ReadonlyArray<{ id: string; name: string }>;
  now: Date;
  newId: () => string;
};

export type SampleData = {
  companies: CompanyRow[];
  contacts: ContactRow[];
  deals: DealRow[];
  tasks: TaskRow[];
  notes: NoteRow[];
  activities: ActivityRow[];
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// ---------------------------------------------------------------------------------------------
// Structure (language-independent)
// ---------------------------------------------------------------------------------------------

const COMPANY_SIZES_LIST: CompanySize[] = ["51-200", "11-50", "201-1000", "11-50", "51-200", "51-200", "1-10", "11-50"];
const COMPANY_CREATED_DAYS_AGO = [120, 110, 105, 95, 90, 85, 70, 60];

/** Company of each contact (index into companies) or null. */
const CONTACT_COMPANY = [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 7, 7, null, null];
const CONTACT_SOURCES_LIST: ContactSource[] = ["website", "referral", "ads", "cold", "other"];
type TagKey = "vip" | "partner" | "newsletter" | "tradeShow";
const CONTACT_TAGS: Partial<Record<number, TagKey[]>> = {
  0: ["vip"],
  4: ["tradeShow"],
  7: ["vip", "partner"],
  9: ["newsletter"],
  13: ["vip"],
  15: ["partner"],
  16: ["newsletter"],
  19: ["tradeShow", "newsletter"],
  21: ["partner"],
};

type DealPlan = {
  /** Index of the stage the deal is on (open) or reached (closed). */
  stage: number;
  status: "open" | "won" | "lost";
  company: number;
  contact: number;
  amountUsd: number;
  createdDaysAgo: number;
  /** Expected close date, days from now (open deals). */
  closeInDays?: number;
  closedDaysAgo?: number;
  lostReason?: LostReason;
  source: ContactSource;
};

const DEALS: DealPlan[] = [
  { stage: 0, status: "open", company: 0, contact: 0, amountUsd: 12000, createdDaysAgo: 3, closeInDays: 40, source: "website" },
  { stage: 0, status: "open", company: 6, contact: 19, amountUsd: 4500, createdDaysAgo: 5, closeInDays: 35, source: "referral" },
  { stage: 0, status: "open", company: 7, contact: 21, amountUsd: 2500, createdDaysAgo: 2, closeInDays: 20, source: "cold" },
  { stage: 1, status: "open", company: 1, contact: 4, amountUsd: 8000, createdDaysAgo: 9, closeInDays: 25, source: "ads" },
  { stage: 1, status: "open", company: 2, contact: 9, amountUsd: 15000, createdDaysAgo: 12, closeInDays: 30, source: "website" },
  { stage: 1, status: "open", company: 3, contact: 11, amountUsd: 6500, createdDaysAgo: 8, closeInDays: 15, source: "referral" },
  { stage: 2, status: "open", company: 2, contact: 7, amountUsd: 24000, createdDaysAgo: 18, closeInDays: 12, source: "referral" },
  { stage: 2, status: "open", company: 1, contact: 6, amountUsd: 9500, createdDaysAgo: 15, closeInDays: 40, source: "ads" },
  { stage: 3, status: "open", company: 4, contact: 13, amountUsd: 18000, createdDaysAgo: 25, closeInDays: 7, source: "cold" },
  { stage: 3, status: "open", company: 5, contact: 16, amountUsd: 11000, createdDaysAgo: 22, closeInDays: 18, source: "website" },
  { stage: 4, status: "open", company: 4, contact: 15, amountUsd: 32000, createdDaysAgo: 35, closeInDays: 4, source: "referral" },
  { stage: 4, status: "open", company: 7, contact: 22, amountUsd: 7000, createdDaysAgo: 30, closeInDays: 10, source: "other" },
  { stage: 4, status: "won", company: 6, contact: 20, amountUsd: 3500, createdDaysAgo: 40, closedDaysAgo: 5, source: "referral" },
  { stage: 4, status: "won", company: 2, contact: 8, amountUsd: 5200, createdDaysAgo: 55, closedDaysAgo: 28, source: "website" },
  { stage: 4, status: "won", company: 5, contact: 17, amountUsd: 14000, createdDaysAgo: 85, closedDaysAgo: 52, source: "ads" },
  { stage: 4, status: "won", company: 0, contact: 1, amountUsd: 21000, createdDaysAgo: 110, closedDaysAgo: 80, source: "referral" },
  { stage: 3, status: "lost", company: 3, contact: 12, amountUsd: 4000, createdDaysAgo: 45, closedDaysAgo: 18, lostReason: "price", source: "ads" },
  { stage: 2, status: "lost", company: 2, contact: 7, amountUsd: 19000, createdDaysAgo: 95, closedDaysAgo: 65, lostReason: "competitor", source: "cold" },
];

type Link = { deal?: number; contact?: number; company?: number };
type TaskPlan = Link & { type: TaskType; dueInHours: number | null; completed?: boolean };

const TASKS: TaskPlan[] = [
  // Overdue
  { type: "call", dueInHours: -50, deal: 8, contact: 13 },
  { type: "email", dueInHours: -26, deal: 4, contact: 9 },
  { type: "todo", dueInHours: -3, deal: 10, contact: 15 },
  // Today
  { type: "meeting", dueInHours: 1, deal: 6, contact: 7 },
  { type: "call", dueInHours: 2, deal: 9, contact: 16 },
  { type: "email", dueInHours: 3, deal: 3, contact: 4 },
  { type: "todo", dueInHours: 4, deal: 11, contact: 22 },
  // This week
  { type: "call", dueInHours: 26, deal: 0, contact: 0 },
  { type: "meeting", dueInHours: 30, deal: 7, contact: 6 },
  { type: "call", dueInHours: 50, deal: 5, contact: 11 },
  { type: "email", dueInHours: 74, deal: 1, contact: 19 },
  { type: "todo", dueInHours: 98, deal: 9 },
  // Later
  { type: "meeting", dueInHours: 8 * 24, company: 2, contact: 9 },
  { type: "call", dueInHours: 12 * 24, contact: 23 },
  { type: "todo", dueInHours: 16 * 24, deal: 2, contact: 21 },
  { type: "email", dueInHours: 21 * 24, company: 4, contact: 14 },
  // No due date
  { type: "todo", dueInHours: null },
  { type: "todo", dueInHours: null, contact: 24 },
  // Done
  { type: "call", dueInHours: -72, deal: 12, contact: 20, completed: true },
  { type: "meeting", dueInHours: -10 * 24, deal: 13, contact: 8, completed: true },
];

type NotePlan = { deal?: number; contact?: number; company?: number; daysAgo: number };

const NOTES: NotePlan[] = [
  { deal: 10, daysAgo: 2 },
  { deal: 8, daysAgo: 4 },
  { deal: 6, daysAgo: 6 },
  { deal: 4, daysAgo: 7 },
  { deal: 3, daysAgo: 8 },
  { deal: 16, daysAgo: 18 },
  { deal: 17, daysAgo: 65 },
  { deal: 15, daysAgo: 80 },
  { contact: 0, daysAgo: 3 },
  { contact: 13, daysAgo: 10 },
  { contact: 4, daysAgo: 12 },
  { contact: 19, daysAgo: 5 },
  { company: 2, daysAgo: 14 },
  { company: 5, daysAgo: 9 },
  { company: 4, daysAgo: 20 },
];

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

type CompanyText = { name: string; domain: string; industry: string; address: string };
/** [first name, last name, position, email local part] */
type ContactText = [string, string, string, string];

type SampleTexts = {
  companies: CompanyText[];
  contacts: ContactText[];
  /** Email domain of contacts without a company. */
  personalDomain: string;
  tags: Record<TagKey, string>;
  deals: string[];
  lostComments: [string, string];
  tasks: string[];
  notes: string[];
};

const TEXTS: Record<Locale, SampleTexts> = {
  ru: {
    companies: [
      { name: "СеверСтрой", domain: "severstroy-group.ru", industry: "Строительство", address: "Санкт-Петербург, Лиговский пр., 50" },
      { name: "Пиксель Медиа", domain: "pixelmedia-studio.ru", industry: "Маркетинг", address: "Москва, ул. Бауманская, 7" },
      { name: "ТехноЛайн", domain: "technoline-pro.ru", industry: "ИТ-услуги", address: "Казань, ул. Пушкина, 12" },
      { name: "Зелёный дом", domain: "zelenydom-eco.ru", industry: "Розничная торговля", address: "Екатеринбург, ул. Малышева, 31" },
      { name: "Логистик Плюс", domain: "logisticplus-cargo.ru", industry: "Логистика", address: "Новосибирск, Красный пр., 88" },
      { name: "МедКлиник", domain: "medclinic-family.ru", industry: "Медицина", address: "Москва, Ленинский пр., 45" },
      { name: "Арт-Кофе", domain: "artcoffee-roasters.ru", industry: "Общепит", address: "Нижний Новгород, ул. Рождественская, 19" },
      { name: "ФинЭксперт", domain: "finexpert-consult.ru", industry: "Финансы", address: "Самара, ул. Куйбышева, 101" },
    ],
    contacts: [
      ["Андрей", "Смирнов", "Генеральный директор", "a.smirnov"],
      ["Ольга", "Кузнецова", "Руководитель закупок", "o.kuznetsova"],
      ["Игорь", "Волков", "Главный инженер", "i.volkov"],
      ["Наталья", "Попова", "Главный бухгалтер", "n.popova"],
      ["Мария", "Соколова", "Арт-директор", "m.sokolova"],
      ["Дмитрий", "Лебедев", "Менеджер проектов", "d.lebedev"],
      ["Екатерина", "Новикова", "Директор по маркетингу", "e.novikova"],
      ["Алексей", "Морозов", "Технический директор", "a.morozov"],
      ["Светлана", "Павлова", "HR-директор", "s.pavlova"],
      ["Сергей", "Козлов", "Руководитель отдела продаж", "s.kozlov"],
      ["Юлия", "Фёдорова", "Офис-менеджер", "y.fedorova"],
      ["Ирина", "Михайлова", "Владелец", "i.mikhaylova"],
      ["Павел", "Николаев", "Управляющий магазином", "p.nikolaev"],
      ["Артём", "Егоров", "Директор по логистике", "a.egorov"],
      ["Анна", "Орлова", "Менеджер по закупкам", "a.orlova"],
      ["Виктор", "Зайцев", "Финансовый директор", "v.zaytsev"],
      ["Елена", "Васильева", "Главный врач", "e.vasilyeva"],
      ["Максим", "Белов", "Администратор клиники", "m.belov"],
      ["Татьяна", "Андреева", "Маркетолог", "t.andreeva"],
      ["Роман", "Григорьев", "Основатель", "r.grigoryev"],
      ["Ксения", "Романова", "Управляющая", "k.romanova"],
      ["Николай", "Степанов", "Партнёр", "n.stepanov"],
      ["Вера", "Ковалёва", "Консультант", "v.kovaleva"],
      ["Григорий", "Титов", "Индивидуальный предприниматель", "g.titov"],
      ["Алина", "Шарова", "Дизайнер", "a.sharova"],
    ],
    personalDomain: "mail.ru",
    tags: { vip: "VIP", partner: "партнёр", newsletter: "рассылка", tradeShow: "выставка" },
    deals: [
      "Ремонт офиса — смета",
      "Сайт для сети кофеен",
      "Консультация по автоматизации",
      "Брендинг нового продукта",
      "Внедрение CRM в отделе продаж",
      "Поставка торгового оборудования",
      "Обслуживание ИТ-инфраструктуры",
      "Весенняя рекламная кампания",
      "Складской учёт под ключ",
      "Корпоративный сайт клиники",
      "Годовой договор на логистику",
      "Аудит финансовой отчётности",
      "Фирменный стиль кофейни",
      "Обучение отдела продаж",
      "Внутренний портал для сотрудников",
      "Проектирование склада",
      "Наружная реклама",
      "Миграция в облако",
    ],
    lostComments: ["Выбрали подрядчика дешевле на 20%.", "Конкурент предложил бесплатный месяц миграции."],
    tasks: [
      "Позвонить по складскому учёту",
      "Отправить коммерческое предложение",
      "Подготовить договор на логистику",
      "Встреча по обслуживанию ИТ",
      "Обсудить структуру сайта клиники",
      "Отправить мудборд",
      "Запросить документы для аудита",
      "Уточнить смету ремонта",
      "Презентация рекламной кампании",
      "Повторный звонок по оборудованию",
      "Отправить примеры работ",
      "Подготовить счёт на предоплату",
      "Квартальная встреча с «ТехноЛайн»",
      "Узнать о новых проектах",
      "Подготовить план автоматизации",
      "Напомнить о продлении договора",
      "Обновить шаблон коммерческого предложения",
      "Попросить рекомендацию",
      "Подтвердить запуск",
      "Провести тренинг для отдела продаж",
    ],
    notes: [
      "Клиент готов подписать годовой договор, ждём согласования юристов.",
      "Нужна интеграция с 1С — уточнить сроки у разработчиков.",
      "Обсудили SLA: реакция 4 часа, выезд инженера на следующий день.",
      "В отделе продаж 12 человек, сейчас ведут сделки в таблицах.",
      "Хотят три варианта логотипа и гайдлайн.",
      "Выбрали подрядчика дешевле на 20%. Вернуться к ним осенью.",
      "Конкурент предложил бесплатный месяц миграции.",
      "Договор подписан, оплата 50/50.",
      "Предпочитает звонки до 11 утра.",
      "Решения принимает вместе с финансовым директором.",
      "Познакомились на конференции по дизайну.",
      "В следующем году открывают ещё две кофейни.",
      "Ключевой клиент: три активных проекта.",
      "Бюджет на следующий год утверждают в декабре.",
      "Работают через тендеры — нужен пакет документов.",
    ],
  },
  en: {
    companies: [
      { name: "Granite Peak Construction", domain: "granitepeak-build.com", industry: "Construction", address: "1200 Larimer St, Denver, CO" },
      { name: "Brightloop Media", domain: "brightloop-media.com", industry: "Marketing", address: "410 Congress Ave, Austin, TX" },
      { name: "Corelane Tech", domain: "corelane-tech.com", industry: "IT services", address: "88 Pine St, Seattle, WA" },
      { name: "Greenleaf Home", domain: "greenleaf-homestore.com", industry: "Retail", address: "715 NW Hoyt St, Portland, OR" },
      { name: "Swiftmile Logistics", domain: "swiftmile-logistics.com", industry: "Logistics", address: "2300 S Halsted St, Chicago, IL" },
      { name: "Harbor Family Clinic", domain: "harborfamilyclinic.com", industry: "Healthcare", address: "55 Atlantic Ave, Boston, MA" },
      { name: "Ember & Bean Coffee", domain: "emberbean-coffee.com", industry: "Food & beverage", address: "19 E Main St, Madison, WI" },
      { name: "Ledgerwise Advisors", domain: "ledgerwise-advisors.com", industry: "Finance", address: "301 S Tryon St, Charlotte, NC" },
    ],
    contacts: [
      ["James", "Carter", "CEO", "james.carter"],
      ["Emily", "Brooks", "Head of Procurement", "emily.brooks"],
      ["Michael", "Reed", "Chief Engineer", "michael.reed"],
      ["Sarah", "Collins", "Controller", "sarah.collins"],
      ["Olivia", "Hayes", "Art Director", "olivia.hayes"],
      ["Daniel", "Foster", "Project Manager", "daniel.foster"],
      ["Sophia", "Turner", "Marketing Director", "sophia.turner"],
      ["Ethan", "Walsh", "CTO", "ethan.walsh"],
      ["Grace", "Kim", "HR Director", "grace.kim"],
      ["Ryan", "Mitchell", "Head of Sales", "ryan.mitchell"],
      ["Chloe", "Bennett", "Office Manager", "chloe.bennett"],
      ["Hannah", "Price", "Owner", "hannah.price"],
      ["Lucas", "Gray", "Store Manager", "lucas.gray"],
      ["Nathan", "Cole", "Logistics Director", "nathan.cole"],
      ["Ava", "Morgan", "Purchasing Manager", "ava.morgan"],
      ["Victor", "Lane", "CFO", "victor.lane"],
      ["Laura", "Bishop", "Medical Director", "laura.bishop"],
      ["Kevin", "Shaw", "Clinic Administrator", "kevin.shaw"],
      ["Megan", "Ross", "Marketing Specialist", "megan.ross"],
      ["Tyler", "Banks", "Founder", "tyler.banks"],
      ["Zoe", "Parker", "General Manager", "zoe.parker"],
      ["Henry", "Wallace", "Partner", "henry.wallace"],
      ["Isabel", "Ward", "Consultant", "isabel.ward"],
      ["Adam", "Fisher", "Independent contractor", "adam.fisher"],
      ["Mia", "Sanders", "Designer", "mia.sanders"],
    ],
    personalDomain: "gmail.com",
    tags: { vip: "VIP", partner: "partner", newsletter: "newsletter", tradeShow: "trade show" },
    deals: [
      "Office renovation estimate",
      "Website for a coffee shop chain",
      "Automation consulting",
      "New product branding",
      "CRM rollout for the sales team",
      "Retail equipment supply",
      "IT infrastructure support",
      "Spring ad campaign",
      "Turnkey warehouse accounting",
      "Clinic website",
      "Annual logistics contract",
      "Financial statements audit",
      "Coffee shop brand identity",
      "Sales team training",
      "Employee intranet portal",
      "Warehouse design",
      "Outdoor advertising",
      "Cloud migration",
    ],
    lostComments: ["They chose a vendor 20% cheaper.", "A competitor offered a free migration month."],
    tasks: [
      "Call about warehouse accounting",
      "Send the proposal",
      "Draft the logistics contract",
      "IT support meeting",
      "Discuss the clinic website structure",
      "Send the moodboard",
      "Request documents for the audit",
      "Clarify the renovation estimate",
      "Present the ad campaign",
      "Follow-up call about equipment",
      "Send portfolio samples",
      "Prepare the prepayment invoice",
      "Quarterly review with Corelane",
      "Check in about new projects",
      "Prepare the automation plan",
      "Send the renewal reminder",
      "Update the proposal template",
      "Ask for a referral",
      "Confirm the launch",
      "Run the sales training session",
    ],
    notes: [
      "Ready to sign the annual contract; waiting for their legal team.",
      "They need an accounting system integration — check timelines with developers.",
      "Agreed on the SLA: 4-hour response, on-site engineer the next day.",
      "Sales team of 12, currently tracking deals in spreadsheets.",
      "They want three logo options and a brand guide.",
      "They chose a vendor 20% cheaper. Follow up in the fall.",
      "A competitor offered a free migration month.",
      "Contract signed, 50/50 payment.",
      "Prefers calls before 11 am.",
      "Makes decisions together with the CFO.",
      "Met at a design conference.",
      "Opening two more coffee shops next year.",
      "Key account: three active projects.",
      "Next year's budget is approved in December.",
      "They buy through tenders — prepare the document pack.",
    ],
  },
};

// ---------------------------------------------------------------------------------------------
// Builder
// ---------------------------------------------------------------------------------------------

/** Sample amounts are planned in USD and converted to round numbers in the workspace currency. */
export function sampleAmount(amountUsd: number, currency: string): number {
  switch (currency) {
    case "RUB":
      return Math.round((amountUsd * 90) / 1000) * 1000;
    case "EUR":
      return Math.round((amountUsd * 0.92) / 100) * 100;
    case "GBP":
      return Math.round((amountUsd * 0.79) / 100) * 100;
    default:
      return amountUsd;
  }
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function samplePhone(locale: Locale, index: number) {
  return locale === "ru"
    ? `+7 (9${pad2(10 + index)}) 555-${pad2(index)}-${pad2((index * 37) % 100)}`
    : `+1 (312) 555-01${pad2(index)}`;
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function buildSampleData(input: SampleDataInput): SampleData {
  const { organizationId, userId, locale, currency, pipelineId, now, newId } = input;
  if (input.stages.length === 0) throw new Error("The default pipeline has no stages");
  const text = TEXTS[locale];
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs);
  const stageAt = (index: number) => input.stages[Math.min(index, input.stages.length - 1)];
  const base = { organizationId, isSample: true, createdBy: userId };
  const activityRows: ActivityRow[] = [];
  const activity = (row: Omit<ActivityRow, "organizationId" | "actorId">) =>
    activityRows.push({ organizationId, actorId: userId, ...row });

  const companyRows: CompanyRow[] = text.companies.map((company, index) => {
    const createdAt = at(-COMPANY_CREATED_DAYS_AGO[index] * DAY);
    return {
      ...base,
      id: newId(),
      name: company.name,
      website: `https://${company.domain}`,
      industry: company.industry,
      size: COMPANY_SIZES_LIST[index],
      address: company.address,
      ownerId: userId,
      createdAt,
      updatedAt: createdAt,
    };
  });

  const contactRows: ContactRow[] = text.contacts.map(([firstName, lastName, position, emailLocal], index) => {
    const companyIndex = CONTACT_COMPANY[index];
    const domain = companyIndex === null ? text.personalDomain : text.companies[companyIndex].domain;
    const createdAt = at(-(100 - index * 3) * DAY);
    return {
      ...base,
      id: newId(),
      firstName,
      lastName,
      email: `${emailLocal}@${domain}`,
      phone: samplePhone(locale, index),
      position,
      companyId: companyIndex === null ? null : companyRows[companyIndex].id,
      source: CONTACT_SOURCES_LIST[index % CONTACT_SOURCES_LIST.length],
      tags: (CONTACT_TAGS[index] ?? []).map((key) => text.tags[key]),
      ownerId: userId,
      createdAt,
      updatedAt: createdAt,
    };
  });

  for (const row of [...companyRows, ...contactRows]) {
    activity({
      entityType: "firstName" in row ? "contact" : "company",
      entityId: row.id as string,
      action: "created",
      createdAt: row.createdAt,
    });
  }

  const columnCounts = new Map<string, number>();
  let lostIndex = 0;
  const dealRows: DealRow[] = DEALS.map((plan, index) => {
    const title = text.deals[index];
    const stage = stageAt(plan.stage);
    const createdAt = at(-plan.createdDaysAgo * DAY);
    const closedAt = plan.closedDaysAgo === undefined ? null : at(-plan.closedDaysAgo * DAY);
    const placed = (columnCounts.get(stage.id) ?? 0) + 1;
    if (plan.status === "open") columnCounts.set(stage.id, placed);
    const id = newId();

    // Feed: created on the first stage, moved stage by stage, then won or lost.
    const end = closedAt ?? at(-HOUR);
    const steps = Math.min(plan.stage, input.stages.length - 1);
    const stepMs = (end.getTime() - createdAt.getTime()) / (steps + 1);
    activity({
      entityType: "deal",
      entityId: id,
      action: "created",
      meta: { title, stageId: stageAt(0).id, stage: stageAt(0).name },
      createdAt,
    });
    for (let step = 1; step <= steps; step += 1) {
      const from = stageAt(step - 1);
      const to = stageAt(step);
      activity({
        entityType: "deal",
        entityId: id,
        action: "stage_changed",
        meta: { title, fromStageId: from.id, fromStage: from.name, toStageId: to.id, toStage: to.name },
        createdAt: new Date(createdAt.getTime() + stepMs * step),
      });
    }
    const amount = sampleAmount(plan.amountUsd, currency);
    let lostComment: string | null = null;
    if (plan.status === "won") {
      activity({
        entityType: "deal",
        entityId: id,
        action: "won",
        meta: { title, stageId: stage.id, amount: amount.toFixed(2), currency },
        createdAt: closedAt ?? undefined,
      });
    } else if (plan.status === "lost") {
      lostComment = text.lostComments[lostIndex] ?? null;
      lostIndex += 1;
      activity({
        entityType: "deal",
        entityId: id,
        action: "lost",
        meta: { title, stageId: stage.id, reason: plan.lostReason, comment: lostComment },
        createdAt: closedAt ?? undefined,
      });
    }

    return {
      ...base,
      id,
      title,
      amount: amount.toFixed(2),
      currency,
      pipelineId,
      stageId: stage.id,
      position: String(plan.status === "open" ? placed * POSITION_STEP : POSITION_STEP),
      contactId: contactRows[plan.contact].id,
      companyId: companyRows[plan.company].id,
      ownerId: userId,
      expectedCloseDate:
        plan.closeInDays !== undefined
          ? isoDate(at(plan.closeInDays * DAY))
          : closedAt
            ? isoDate(closedAt)
            : null,
      source: plan.source,
      status: plan.status,
      lostReason: plan.lostReason ?? null,
      lostComment,
      closedAt,
      createdAt,
      updatedAt: closedAt ?? createdAt,
    };
  });

  const link = (plan: Link) => ({
    dealId: plan.deal === undefined ? null : (dealRows[plan.deal].id as string),
    contactId: plan.contact === undefined ? null : (contactRows[plan.contact].id as string),
    companyId:
      plan.company !== undefined
        ? (companyRows[plan.company].id as string)
        : plan.deal !== undefined
          ? (dealRows[plan.deal].companyId ?? null)
          : null,
  });

  const taskRows: TaskRow[] = TASKS.map((plan, index) => {
    const title = text.tasks[index];
    const dueAt = plan.dueInHours === null ? null : at(plan.dueInHours * HOUR);
    const createdAt = at(-Math.max(2, Math.ceil(-(plan.dueInHours ?? 0) / 24) + 2) * DAY);
    const completedAt = plan.completed && dueAt ? new Date(dueAt.getTime() + HOUR) : null;
    const id = newId();
    activity({ entityType: "task", entityId: id, action: "created", meta: { title }, createdAt });
    if (completedAt) {
      activity({ entityType: "task", entityId: id, action: "task_completed", meta: { title }, createdAt: completedAt });
    }
    return {
      ...base,
      id,
      title,
      type: plan.type,
      dueAt,
      assigneeId: userId,
      ...link(plan),
      completedAt,
      createdAt,
      updatedAt: completedAt ?? createdAt,
    };
  });

  const noteRows: NoteRow[] = NOTES.map((plan, index) => {
    const body = text.notes[index];
    const createdAt = at(-plan.daysAgo * DAY + 2 * HOUR);
    const id = newId();
    const parent =
      plan.deal !== undefined
        ? { entityType: "deal" as const, entityId: dealRows[plan.deal].id as string }
        : plan.contact !== undefined
          ? { entityType: "contact" as const, entityId: contactRows[plan.contact].id as string }
          : { entityType: "company" as const, entityId: companyRows[plan.company as number].id as string };
    activity({
      ...parent,
      action: "note_added",
      meta: { noteId: id, excerpt: body.length > 140 ? `${body.slice(0, 140)}…` : body },
      createdAt,
    });
    return {
      ...base,
      id,
      body,
      authorId: userId,
      dealId: parent.entityType === "deal" ? parent.entityId : null,
      contactId: parent.entityType === "contact" ? parent.entityId : null,
      companyId: parent.entityType === "company" ? parent.entityId : null,
      createdAt,
      updatedAt: createdAt,
    };
  });

  return {
    companies: companyRows,
    contacts: contactRows,
    deals: dealRows,
    tasks: taskRows,
    notes: noteRows,
    activities: activityRows,
  };
}
