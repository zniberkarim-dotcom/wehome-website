import { describe, expect, it } from "vitest";
import { casablancaInstant, proposeSlots, MAX_SLOTS } from "./visitSlots";
import { isFixedHoliday } from "./moroccoHolidays";

describe("visit slots", () => {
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

describe("Morocco on UTC+0 since 20 September 2026", () => {
  it("10:00 in Morocco on 24 December 2026 is 10:00Z, whatever tzdata the browser has", () => {
    expect(casablancaInstant("2026-12-24", "10:00").toISOString()).toBe("2026-12-24T10:00:00.000Z");
    expect(casablancaInstant("2027-04-10", "17:00").toISOString()).toBe("2027-04-10T17:00:00.000Z");
  });
  it("before the switch it is still UTC+1 outside Ramadan", () => {
    expect(casablancaInstant("2026-07-01", "10:00").toISOString()).toBe("2026-07-01T09:00:00.000Z");
  });
});

describe("fixed Moroccan public holidays", () => {
  it("offers no slot on a fixed holiday (1 Jan, 11 Jan, 14 Jan, 1 May, 30 Jul, 14/20/21 Aug, 6 Nov, 18 Nov)", () => {
    const holidays = ["2027-01-01", "2027-01-11", "2027-01-14", "2027-05-01", "2027-07-30", "2027-08-14", "2027-08-20", "2027-08-21", "2027-11-06", "2027-11-18"];
    for (const h of holidays) {
      expect(isFixedHoliday(h), h).toBe(true);
      const start = new Date(Date.parse(`${h}T00:00:00Z`) - 3 * 86_400_000);
      const offered = proposeSlots(start, 10).map((d) => d.day);
      expect(offered, h).not.toContain(h);
    }
  });
  it("a normal working day is still offered", () => {
    expect(isFixedHoliday("2027-01-12")).toBe(false);
    const days = proposeSlots(new Date("2027-01-08T08:00:00Z"), 7).map((d) => d.day);
    expect(days).toContain("2027-01-12");
    expect(days).not.toContain("2027-01-11");
    expect(days).not.toContain("2027-01-14");
  });
  it("does not pretend to know the religious holidays (they move every year)", () => {
    expect(isFixedHoliday("2027-03-10")).toBe(false);
  });
});
