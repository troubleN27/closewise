import { describe, expect, it } from "vitest";
import { buildDefaultPipeline } from "@/lib/default-pipeline";

describe("buildDefaultPipeline", () => {
  it("has the five standard stages in order with 10/25/50/70/90% probability", () => {
    const pipeline = buildDefaultPipeline("ru");
    expect(pipeline.stages.map((stage) => stage.name)).toEqual([
      "Новая заявка",
      "Квалификация",
      "Встреча",
      "Предложение",
      "Переговоры",
    ]);
    expect(pipeline.stages.map((stage) => stage.probability)).toEqual([10, 25, 50, 70, 90]);
    expect(pipeline.stages.map((stage) => stage.position)).toEqual([0, 1, 2, 3, 4]);
  });

  it("uses the creator's language", () => {
    const pipeline = buildDefaultPipeline("en");
    expect(pipeline.name).toBe("Sales");
    expect(pipeline.stages[0].name).toBe("New lead");
    expect(pipeline.stages[4].name).toBe("Negotiation");
  });
});
