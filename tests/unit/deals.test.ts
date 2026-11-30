import { describe, expect, it } from "vitest";
import { parseDealFilters, parseTaskFilters } from "@/lib/crm-filters";
import { can, canDeleteTask } from "@/lib/permissions";
import { insertIndex, needsRenumber, placeAt, positionBetween, renumbered, POSITION_STEP } from "@/lib/position";
import { prefixQuery } from "@/lib/search-query";
import { dayKey, groupTasks, taskGroup } from "@/lib/task-groups";
import { dealSchema, lostSchema, parseAmount, stageSchema, taskFormSchema, taskSchema } from "@/lib/validations/deals";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("kanban positions", () => {
  it("places between neighbours and at the ends", () => {
    expect(positionBetween(null, null)).toBe(POSITION_STEP);
    expect(positionBetween(1024, null)).toBe(2048);
    expect(positionBetween(null, 1024)).toBe(0);
    expect(positionBetween(1024, 2048)).toBe(1536);
  });

  it("asks for renumbering when there is no room", () => {
    expect(needsRenumber(1, 1)).toBe(true);
    expect(needsRenumber(1, 1 + 1e-9)).toBe(true);
    expect(needsRenumber(1, 2)).toBe(false);
    expect(needsRenumber(null, 1)).toBe(false);
    expect(renumbered(3)).toEqual([1024, 2048, 3072]);
  });

  it("finds the insert index from neighbour ids", () => {
    const column = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(insertIndex(column, "a")).toBe(1);
    expect(insertIndex(column, "c")).toBe(3);
    expect(insertIndex(column, null, "a")).toBe(0);
    expect(insertIndex(column, undefined, "b")).toBe(1);
    // Unknown neighbours (stale board): prev wins, then next, else the end.
    expect(insertIndex(column, "x", "b")).toBe(1);
    expect(insertIndex(column, "x")).toBe(3);
    expect(insertIndex(column, null, null)).toBe(3);
  });

  it("computes the new position or requests a re-spacing", () => {
    const column = [{ position: 1024 }, { position: 2048 }];
    expect(placeAt(column, 0)).toEqual({ renumber: false, position: 0 });
    expect(placeAt(column, 1)).toEqual({ renumber: false, position: 1536 });
    expect(placeAt(column, 2)).toEqual({ renumber: false, position: 3072 });
    expect(placeAt([{ position: 5 }, { position: 5 }], 1)).toEqual({ renumber: true });
  });

  it("keeps an order across many inserts at the same spot", () => {
    let prev = 1024;
    const next = 2048;
    for (let i = 0; i < 30; i++) {
      const position = positionBetween(prev, next);
      expect(position).toBeGreaterThan(prev);
      expect(position).toBeLessThan(next);
      prev = position;
    }
  });
});

describe("task groups", () => {
  // Wednesday, 2026-12-02 12:00 UTC.
  const now = new Date("2026-12-02T12:00:00Z");

  it("formats day keys in a time zone", () => {
    expect(dayKey(new Date("2026-12-02T22:30:00Z"), "UTC")).toBe("2026-12-02");
    expect(dayKey(new Date("2026-12-02T22:30:00Z"), "Europe/Moscow")).toBe("2026-12-03");
    expect(dayKey(new Date("2026-12-02T02:00:00Z"), "America/New_York")).toBe("2026-12-01");
  });

  it("groups by due date", () => {
    expect(taskGroup(null, now, "UTC")).toBe("noDue");
    expect(taskGroup("2026-12-02T11:59:00Z", now, "UTC")).toBe("overdue");
    expect(taskGroup("2026-12-01T09:00:00Z", now, "UTC")).toBe("overdue");
    expect(taskGroup("2026-12-02T18:00:00Z", now, "UTC")).toBe("today");
    expect(taskGroup("2026-12-03T09:00:00Z", now, "UTC")).toBe("week");
    expect(taskGroup("2026-12-06T21:00:00Z", now, "UTC")).toBe("week"); // Sunday
    expect(taskGroup("2026-12-07T09:00:00Z", now, "UTC")).toBe("later"); // next Monday
  });

  it("uses the viewer's time zone", () => {
    // 23:30 UTC on Wednesday is already Thursday in Moscow, still today in UTC.
    expect(taskGroup("2026-12-02T23:30:00Z", now, "UTC")).toBe("today");
    expect(taskGroup("2026-12-02T23:30:00Z", now, "Europe/Moscow")).toBe("week");
    // Sunday 22:00 UTC is Monday in Moscow: next week there.
    expect(taskGroup("2026-12-06T22:00:00Z", now, "UTC")).toBe("week");
    expect(taskGroup("2026-12-06T22:00:00Z", now, "Europe/Moscow")).toBe("later");
  });

  it("treats Sunday as the last day of the week", () => {
    const sunday = new Date("2026-12-06T08:00:00Z");
    expect(taskGroup("2026-12-06T20:00:00Z", sunday, "UTC")).toBe("today");
    expect(taskGroup("2026-12-07T08:00:00Z", sunday, "UTC")).toBe("later");
  });

  it("splits a list keeping the order", () => {
    const tasks = [
      { id: 1, dueAt: "2026-12-01T10:00:00Z" },
      { id: 2, dueAt: "2026-12-02T15:00:00Z" },
      { id: 3, dueAt: null },
      { id: 4, dueAt: "2026-12-02T16:00:00Z" },
    ];
    const groups = groupTasks(tasks, now, "UTC");
    expect(groups.overdue.map((t) => t.id)).toEqual([1]);
    expect(groups.today.map((t) => t.id)).toEqual([2, 4]);
    expect(groups.noDue.map((t) => t.id)).toEqual([3]);
  });
});

describe("deal validation", () => {
  const base = { title: "Website", currency: "USD", pipelineId: uuid(1), stageId: uuid(2) };

  it("parses amounts written by people", () => {
    expect(parseAmount("1 200,50")).toBe(1200.5);
    expect(parseAmount("")).toBe(0);
    expect(Number.isNaN(parseAmount("12abc"))).toBe(true);
    expect(dealSchema.parse({ ...base, amount: "1 500" }).amount).toBe(1500);
  });

  it("rejects bad amounts, missing stages and dates", () => {
    expect(dealSchema.safeParse({ ...base, amount: "-5" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...base, amount: "1e20" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...base, stageId: "" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...base, expectedCloseDate: "2026-13-40" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...base, currency: "JPY" }).success).toBe(false);
  });

  it("normalizes optional fields", () => {
    const data = dealSchema.parse({ ...base, amount: "", contactId: "", source: "", expectedCloseDate: "", notes: "  " });
    expect(data).toMatchObject({ amount: 0, contactId: null, source: null, expectedCloseDate: null, notes: null });
  });

  it("requires a lost reason from the list", () => {
    expect(lostSchema.safeParse({ reason: "price" }).success).toBe(true);
    expect(lostSchema.safeParse({ reason: "weather" }).success).toBe(false);
  });

  it("validates stages", () => {
    expect(stageSchema.parse({ name: " Demo ", probability: "40" })).toEqual({ name: "Demo", probability: 40 });
    expect(stageSchema.safeParse({ name: "Demo", probability: 101 }).success).toBe(false);
    expect(stageSchema.safeParse({ name: "Demo", probability: "4.5" }).success).toBe(false);
    expect(stageSchema.safeParse({ name: "", probability: 10 }).success).toBe(false);
  });
});

describe("task validation", () => {
  it("accepts ISO due dates with an offset only", () => {
    expect(taskSchema.parse({ title: "Call", type: "call", dueAt: "2026-12-02T10:00:00.000Z" }).dueAt).toEqual(
      new Date("2026-12-02T10:00:00.000Z"),
    );
    expect(taskSchema.parse({ title: "Call", type: "call", dueAt: "" }).dueAt).toBeNull();
    // A local time without an offset would be read in the server's time zone.
    expect(taskSchema.safeParse({ title: "Call", type: "call", dueAt: "2026-12-02T10:00" }).success).toBe(false);
  });

  it("checks the form variant with datetime-local values", () => {
    expect(taskFormSchema.safeParse({ title: "Call", type: "call", dueAt: "2026-12-02T10:00" }).success).toBe(true);
    expect(taskFormSchema.safeParse({ title: "", type: "call", dueAt: "" }).success).toBe(false);
    expect(taskFormSchema.safeParse({ title: "Call", type: "fax", dueAt: "" }).success).toBe(false);
  });
});

describe("deal and task filters", () => {
  it("parses deal list filters from the URL", () => {
    const filters = parseDealFilters(
      new URLSearchParams("view=list&pipeline=" + uuid(1) + "&status=won&amountMin=100&amountMax=abc&closeFrom=2026-12-01&sort=amount&dir=asc"),
    );
    expect(filters).toMatchObject({
      view: "list",
      pipeline: uuid(1),
      status: "won",
      amountMin: 100,
      amountMax: undefined,
      closeFrom: "2026-12-01",
      sort: "amount",
      dir: "asc",
    });
    expect(parseDealFilters({}).view).toBe("board");
    expect(parseDealFilters({ status: "archived" }).status).toBeUndefined();
  });

  it("parses task filters with 'me' as the default assignee", () => {
    expect(parseTaskFilters({})).toEqual({ assignee: "me", type: undefined, done: false, page: 1 });
    expect(parseTaskFilters({ assignee: "all", type: "call", done: "1" })).toMatchObject({ assignee: "all", type: "call", done: true });
    expect(parseTaskFilters({ assignee: uuid(5) }).assignee).toBe(uuid(5));
    expect(parseTaskFilters({ assignee: "someone" }).assignee).toBe("me");
  });
});

describe("task deletion rights", () => {
  const task = { createdBy: "author", assigneeId: "assignee" };

  it("lets members delete tasks they created or are assigned", () => {
    expect(canDeleteTask("member", "author", task)).toBe(true);
    expect(canDeleteTask("member", "assignee", task)).toBe(true);
    expect(canDeleteTask("member", "other", task)).toBe(false);
  });

  it("lets admins and the owner delete any task", () => {
    expect(can("admin", "task.deleteOthers")).toBe(true);
    expect(canDeleteTask("admin", "other", task)).toBe(true);
    expect(canDeleteTask("owner", "other", task)).toBe(true);
  });
});

describe("search query", () => {
  it("builds a prefix tsquery from words", () => {
    expect(prefixQuery("Acme cor")).toBe("acme:* & cor:*");
    expect(prefixQuery("  Иван  ")).toBe("иван:*");
    expect(prefixQuery("a&b|c:*!")).toBe("a:* & b:* & c:*");
    expect(prefixQuery("!!!")).toBeNull();
  });
});
