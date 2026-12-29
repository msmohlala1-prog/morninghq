import type { Medication, MedicationLog } from "./types";
import { weekdayOf } from "./dates.ts";

export const AS_NEEDED = "As needed";
export const WEEKLY = "Weekly";
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const DEFAULT_TIMES: Record<string, string[]> = {
  "Once daily": ["08:00"],
  "Twice daily": ["08:00", "20:00"],
  "Three times daily": ["08:00", "14:00", "20:00"],
  [WEEKLY]: ["08:00"],
  [AS_NEEDED]: [],
};
export const FREQUENCIES = Object.keys(DEFAULT_TIMES);

/** Minutes after the scheduled time before a dose is flagged. */
export const LATE_AFTER = 60;

/** The right number of times for a frequency, keeping any already entered. */
export function timesFor(frequency: string, current: string[]): string[] {
  const defaults = DEFAULT_TIMES[frequency] ?? current;
  return defaults.map((t, i) => current[i] ?? t);
}

/** What still has to be filled in before the schedule can be trusted. */
export function scheduleGap(med: Pick<Medication, "frequency" | "times" | "weekday">): string | null {
  const need = DEFAULT_TIMES[med.frequency]?.length ?? 0;
  if (med.times.length < need) {
    return `Set to ${med.frequency.toLowerCase()}, but only ${med.times.length} of ${need} times is entered.`;
  }
  if (med.frequency === WEEKLY && med.weekday == null) return "Set to weekly, but no day is chosen, so reminders can't be sent for it.";
  return null;
}

export type Dose = { time: string; log?: MedicationLog; state: "taken" | "skipped" | "missed" | "late" | "pending" };

/**
 * One medicine's doses for a day. `other` holds entries that match no scheduled
 * time: as-needed doses, or doses recorded before the schedule was changed.
 * They must stay visible so nobody gives the dose again.
 */
export function dosesFor(med: Medication, logs: MedicationLog[], day: string, minutesNow: number) {
  const mine = logs.filter((l) => l.medicationId === med.id && l.logDate === day);
  const due =
    med.frequency !== AS_NEEDED &&
    (med.frequency !== WEEKLY || med.weekday == null || med.weekday === weekdayOf(day));

  const scheduled: Dose[] = !due ? [] : [...med.times].sort().map((time) => {
    const log = mine.find((l) => l.doseTime === time);
    if (log) return { time, log, state: log.status };
    const [h, m] = time.split(":").map(Number);
    return { time, state: minutesNow > h * 60 + m + LATE_AFTER ? "late" : "pending" };
  });
  const other = mine.filter((l) => !scheduled.some((d) => d.log === l));
  return { scheduled, other };
}
