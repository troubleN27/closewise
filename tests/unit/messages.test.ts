import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";

function keys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

describe("translations", () => {
  it("RU and EN have the same keys", () => {
    expect(keys(en).sort()).toEqual(keys(ru).sort());
  });

  it("have no empty strings", () => {
    const empty = (messages: object) =>
      keys(messages).filter((path) => {
        const value = path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], messages);
        return typeof value === "string" && value.trim() === "";
      });
    expect(empty(ru)).toEqual([]);
    expect(empty(en)).toEqual([]);
  });
});
