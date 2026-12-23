import { describe, expect, it } from "vitest";
import { casablancaInstant, proposeSlots, MAX_SLOTS } from "./visitSlots";

describe("visit slots", () => {
  it("Casablanca wall time round-trips through the runtime time-zone data", () => {
    const wall = (d: Date) =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Casablanca",
        hourCycle: "h23",
        hour: "2-digit",
        minute: "2-digit",
      }).format(d);
    for (const day of ["2026-12-24", "2027-02-10", "2027-07-01"])
      for (const t of ["10:00", "14:00", "17:00"]) expect(wall(casablancaInstant(day, t))).toBe(t);
  });
  it("proposes 7 days of slots, never a Sunday, none closer than 3 hours", () => {
    const now = new Date("2026-12-23T08:30:00Z"); // Wed 09:30 in Casablanca
    const days = proposeSlots(now);
    expect(days).toHaveLength(7);
    expect(days.every((d) => !/dimanche/i.test(d.label))).toBe(true);
    const all = days.flatMap((d) => d.slots.map((s) => Date.parse(s.iso)));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(now.getTime() + 3 * 3_600_000);
    expect(days[0].slots.length).toBeGreaterThan(0);
    expect(days[0].slots.length).toBeLessThan(3);
  });
  it("late in the day, today is skipped", () => {
    const days = proposeSlots(new Date("2026-12-23T16:00:00Z"));
    expect(days[0].day).toBe("2026-12-24");
  });
  it("no more than three slots may be picked", () => {
    expect(MAX_SLOTS).toBe(3);
  });
});
