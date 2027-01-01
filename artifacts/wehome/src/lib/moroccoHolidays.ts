/**
 * Moroccan FIXED public holidays (the same every year): no visit is offered on these days.
 * The religious holidays (Aid al-Fitr, Aid al-Adha, Muharram, Mawlid) move every year and are NOT here: the agent confirms the slot.
 * Keep equal to public.is_fixed_public_holiday in the CRM database (request_visit refuses these days too).
 */
export const FIXED_HOLIDAYS: readonly string[] = [
  "01-01", // Nouvel an
  "01-11", // Manifeste de l'indépendance
  "01-14", // Nouvel an amazigh (Yennayer)
  "05-01", // Fête du travail
  "07-30", // Fête du trône
  "08-14", // Allégeance Oued Eddahab
  "08-20", // Révolution du roi et du peuple
  "08-21", // Fête de la jeunesse
  "11-06", // Marche verte
  "11-18", // Fête de l'indépendance
];

/** "2026-12-25" (a Casablanca calendar day) → true on a fixed public holiday. */
export function isFixedHoliday(day: string): boolean {
  return FIXED_HOLIDAYS.includes(day.slice(5, 10));
}
