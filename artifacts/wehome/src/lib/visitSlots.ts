/**
 * Visit slots offered on a listing page ("Demander une visite").
 * The visitor picks up to three; the CRM agent then plans or confirms one.
 * Times are Casablanca wall-clock times, sent as exact instants (the database re-checks hours and notice).
 */
import { isFixedHoliday } from "./moroccoHolidays";

export const SLOT_TIMES = ["10:00", "14:00", "17:00"] as const;
export const MAX_SLOTS = 3;
const TZ = "Africa/Casablanca";
// Morocco is on UTC+0 for good since 20 September 2026 (tzdata 2026c). A browser with older tzdata would still
// say UTC+1 and offer slots an hour off, so from that date on we use plain UTC. Keep this equal to the CRM
// (lib/dates/zone.ts) and to the database function request_visit.
const GMT_SWITCH = Date.UTC(2026, 8, 20, 2, 0, 0);
const zoneAt = (at: Date) => (at.getTime() >= GMT_SWITCH ? "UTC" : TZ);

/** Offset (ms) of Casablanca from UTC at a given instant (it is +1 most of the year, 0 during Ramadan). */
function offsetMs(at: Date): number {
  if (at.getTime() >= GMT_SWITCH) return 0;
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return (
    Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) -
    Math.floor(at.getTime() / 1000) * 1000
  );
}

/** "2026-12-24" + "10:00" in Casablanca → the matching instant. */
export function casablancaInstant(day: string, time: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let t = guess - offsetMs(new Date(guess));
  t = guess - offsetMs(new Date(t));
  return new Date(t);
}

export interface SlotDay {
  day: string;
  label: string;
  slots: { iso: string; time: string }[];
}

const dayKey = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: zoneAt(d),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);

/** The next `days` days (Sundays and the fixed public holidays skipped), each with the slots that are still at least 3 h away. */
export function proposeSlots(now: Date = new Date(), days = 7): SlotDay[] {
  const out: SlotDay[] = [];
  const earliest = now.getTime() + 3 * 3_600_000;
  for (let i = 0; out.length < days && i < days + 7; i += 1) {
    const probe = new Date(now.getTime() + i * 86_400_000);
    const day = dayKey(probe);
    const dow = new Intl.DateTimeFormat("en-US", {
      timeZone: zoneAt(casablancaInstant(day, "12:00")),
      weekday: "short",
    }).format(casablancaInstant(day, "12:00"));
    if (dow === "Sun" || isFixedHoliday(day)) continue;
    const slots = SLOT_TIMES.map((time) => ({ time, at: casablancaInstant(day, time) }))
      .filter((s) => s.at.getTime() >= earliest)
      .map((s) => ({ iso: s.at.toISOString(), time: s.time }));
    if (slots.length === 0) continue;
    out.push({
      day,
      label: new Intl.DateTimeFormat("fr-FR", {
        timeZone: zoneAt(casablancaInstant(day, "12:00")),
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(casablancaInstant(day, "12:00")),
      slots,
    });
  }
  return out;
}
