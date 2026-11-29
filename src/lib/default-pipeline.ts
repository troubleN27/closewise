import type { Locale } from "@/i18n/routing";

export type DefaultStageKey = "newLead" | "qualification" | "meeting" | "proposal" | "negotiation";

export const DEFAULT_STAGES: ReadonlyArray<{ key: DefaultStageKey; probability: number }> = [
  { key: "newLead", probability: 10 },
  { key: "qualification", probability: 25 },
  { key: "meeting", probability: 50 },
  { key: "proposal", probability: 70 },
  { key: "negotiation", probability: 90 },
];

const NAMES: Record<Locale, { pipeline: string; stages: Record<DefaultStageKey, string> }> = {
  ru: {
    pipeline: "Продажи",
    stages: {
      newLead: "Новая заявка",
      qualification: "Квалификация",
      meeting: "Встреча",
      proposal: "Предложение",
      negotiation: "Переговоры",
    },
  },
  en: {
    pipeline: "Sales",
    stages: {
      newLead: "New lead",
      qualification: "Qualification",
      meeting: "Meeting",
      proposal: "Proposal",
      negotiation: "Negotiation",
    },
  },
};

/** Default pipeline created with every new workspace, named in the creator's language. */
export function buildDefaultPipeline(locale: Locale) {
  const names = NAMES[locale];
  return {
    name: names.pipeline,
    stages: DEFAULT_STAGES.map((stage, index) => ({
      name: names.stages[stage.key],
      probability: stage.probability,
      position: index,
    })),
  };
}
