"use client";

import { AS_NEEDED, FREQUENCIES, WEEKDAYS, WEEKLY, timesFor } from "@/lib/doses";
import type { MedicationInput } from "@/lib/queries";

export const EMPTY_MEDICATION: MedicationInput = {
  name: "", dosage: "", frequency: "Once daily", times: ["08:00"], weekday: null, notes: "",
};

/** The first thing wrong with a medicine, or null if it can be saved. */
export function medicationProblem(med: MedicationInput): string | null {
  if (!med.name.trim()) return "Enter the medicine's name.";
  if (med.times.some((t) => !t)) return `Enter every time for ${med.name.trim()}.`;
  if (new Set(med.times).size < med.times.length) return `${med.name.trim()} has the same time twice.`;
  if (med.frequency === WEEKLY && med.weekday == null) return `Choose the day for ${med.name.trim()}.`;
  return null;
}

const field = "w-full px-3 py-2.5 rounded-lg border border-card-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background";

export function MedicationFields({ value, onChange }: {
  value: MedicationInput;
  onChange: (value: MedicationInput) => void;
}) {
  const set = (change: Partial<MedicationInput>) => onChange({ ...value, ...change });

  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="col-span-2 sm:col-span-1">
        <span className="text-xs text-muted mb-1 block">Medication name</span>
        <input type="text" value={value.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Metformin" className={field} />
      </label>
      <label className="col-span-2 sm:col-span-1">
        <span className="text-xs text-muted mb-1 block">Dosage</span>
        <input type="text" value={value.dosage} onChange={(e) => set({ dosage: e.target.value })} placeholder="e.g. 500mg" className={field} />
      </label>
      <label className="col-span-2">
        <span className="text-xs text-muted mb-1 block">Frequency</span>
        <select
          value={value.frequency}
          onChange={(e) => set({
            frequency: e.target.value,
            times: timesFor(e.target.value, value.times),
            weekday: e.target.value === WEEKLY ? value.weekday : null,
          })}
          className={field}
        >
          {FREQUENCIES.map((f) => <option key={f}>{f}</option>)}
        </select>
      </label>
      {value.frequency === WEEKLY && (
        <label>
          <span className="text-xs text-muted mb-1 block">Day</span>
          <select
            value={value.weekday ?? ""}
            onChange={(e) => set({ weekday: e.target.value === "" ? null : Number(e.target.value) })}
            className={field}
          >
            <option value="">Choose a day</option>
            {WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select>
        </label>
      )}
      {value.frequency !== AS_NEEDED && value.times.map((time, i) => (
        <label key={i}>
          <span className="text-xs text-muted mb-1 block">{value.times.length > 1 ? `Time ${i + 1}` : "Time"}</span>
          <input
            type="time"
            value={time}
            onChange={(e) => set({ times: value.times.map((t, j) => (j === i ? e.target.value : t)) })}
            className={field}
          />
        </label>
      ))}
      <label className="col-span-2">
        <span className="text-xs text-muted mb-1 block">Notes (optional)</span>
        <input type="text" value={value.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. Take with food" className={field} />
      </label>
    </div>
  );
}
