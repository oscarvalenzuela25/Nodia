import { describe, expect, it } from "vitest";
import { applyDemoCalendarWrite } from "../../../../modules/teacher/infrastructure/studyCalendarDemo";

const requestKey = "40000000-0000-4000-8000-000000000001";

function importCalendar() {
  const created = applyDemoCalendarWrite(undefined, {
    kind: "create",
    payload: {
      request_key: requestKey,
      plan: {
        version: 1,
        title: "Plan de lectura",
        categories: ["Lectura"],
        schedule: { kind: "dated", start: "2028-02-28", end: "2028-03-01" },
        days: [{ date: "2028-02-29", minutes: 15, activities: [{ text: "Leer", source: { label: "Material", url: "https://example.com/reference" } }] }],
      },
      new_categories: ["Lectura"],
    },
  });
  if (created.result.kind !== "create") throw new Error("Expected a calendar creation");
  return { state: created.data, plan: created.result.data };
}

describe("demo calendar state", () => {
  it("projects civil days in order, writes the exact revision and duplicates the content with fresh IDs and progress", () => {
    const { state, plan } = importCalendar();
    expect(plan.days.map(day => day.date)).toEqual(["2028-02-28", "2028-02-29", "2028-03-01"]);
    expect(plan.days.map(day => day.activity_count)).toEqual([0, 1, 0]);
    const day = state.plans[0].days[1];
    const activity = day.activities[0];
    const update = {
      revision: day.revision, title: "Lectura de la unidad", notes: "Primera parte", minutes: 20,
      activities: [{ id: activity.id, text: activity.text, source: activity.source ?? undefined, completed: true }],
    };
    const written = applyDemoCalendarWrite(state, { kind: "day", planId: plan.id, dayId: day.id, update });
    expect(written.result).toMatchObject({ kind: "day", data: { completed: true, revision: 2, activities: [{ id: activity.id }] } });
    expect(() => applyDemoCalendarWrite(written.data, { kind: "day", planId: plan.id, dayId: day.id, update }))
      .toThrow(expect.objectContaining({ code: "conflict" }));
    const copy = applyDemoCalendarWrite(written.data, { kind: "duplicate", id: plan.id, title: "Copia de Plan de lectura" });
    expect(copy.result).toMatchObject({
      kind: "duplicate", data: { completed_count: 0, schedule: plan.schedule, categories: plan.categories },
    });
    const copied = copy.data.plans[0];
    expect(copied.id).not.toBe(plan.id);
    expect(copied.days[1]).toMatchObject({ revision: 1, completed: false, notes: "Primera parte", minutes: 20,
      activities: [{ text: "Leer", source: activity.source, completed: false }] });
    expect(copied.days[1].id).not.toBe(day.id);
    expect(copied.days[1].activities[0].id).not.toBe(activity.id);
    expect(copy.data.plans[1].days[1].completed).toBe(true);
  });

  it("rejects category collisions and unconfirmed categories without mutating the previous state", () => {
    const { state } = importCalendar();
    expect(() => applyDemoCalendarWrite(state, { kind: "category-create", payload: { name: "  ＬＥＣＴＵＲＡ ", color: "green" } }))
      .toThrow(expect.objectContaining({ rule: "calendar_category_duplicate" }));
    expect(() => applyDemoCalendarWrite(state, {
      kind: "create",
      payload: {
        request_key: requestKey,
        plan: { version: 1, title: "Nuevo", categories: ["Historia", "Biología"], schedule: { kind: "numbered", days: 1 } },
        new_categories: ["Historia"],
      },
    })).toThrow(expect.objectContaining({ rule: "calendar_category_required" }));
    expect(state.categories.map(category => category.name)).toEqual(["Lectura"]);
    expect(state.plans).toHaveLength(1);
  });
});
