"use client";

import { useState } from "react";
import { AlertTriangle, Check, Clock, Pill } from "lucide-react";
import { EMPTY_MEDICATION, MedicationFields, medicationProblem } from "../medication-fields";
import { formatClock, formatTimeOfDay } from "@/lib/dates";
import { AS_NEEDED, WEEKDAYS, WEEKLY, dosesFor, scheduleGap } from "@/lib/doses";
import type { MedicationInput } from "@/lib/queries";
import type { Medication, MedicationLog } from "@/lib/types";

export function MedicationsTab({ circleId, medications, logs, day, minutesNow, timeZone, canAdd, onChanged }: {
  circleId: string;
  medications: Medication[];
  logs: MedicationLog[];
  day: string;
  minutesNow: number;
  timeZone: string;
  /** False once the trial is over and nobody has subscribed. Mistakes can still be corrected. */
  canAdd: boolean;
  /** Reloads from the database, so the screen only shows what was really saved. */
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);

  const run = async (action: () => Promise<string | void>, failed: string) => {
    setBusy(true);
    setMessage(null);
    try {
      const note = await action();
      if (note) setMessage({ text: note, bad: false });
    } catch {
      setMessage({ text: failed, bad: true });
      setBusy(false);
      return;
    }
    await onChanged();
    setBusy(false);
  };

  const take = (med: Medication, time: string | null) =>
    run(async () => {
      const { logDose } = await import("@/lib/queries");
      if ((await logDose(med, day, time)) === "already_logged") {
        return `Someone already recorded the ${formatClock(time!)} dose of ${med.name}. Check below before giving it again.`;
      }
    }, `Not saved: ${med.name} is not marked as taken. Check your connection and try again.`);

  const undo = (med: Medication, log: MedicationLog) =>
    run(async () => {
      const { undoDose } = await import("@/lib/queries");
      await undoDose(log.id);
    }, `Not saved: ${med.name} is still marked as taken. Check your connection and try again.`);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Today&apos;s Schedule</h2>
        {canAdd && editing !== "new" && (
          <button
            onClick={() => setEditing("new")}
            className="bg-primary text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-primary-dark transition-colors cursor-pointer"
          >
            + Add medicine
          </button>
        )}
      </div>

      {message && (
        <p role="alert" className={`text-sm rounded-lg px-3 py-2 ${message.bad ? "text-accent-red bg-accent-red-light" : "bg-primary-light text-primary-dark"}`}>
          {message.text}
        </p>
      )}

      {editing === "new" && (
        <MedicationEditor circleId={circleId} onDone={() => setEditing(null)} onChanged={onChanged} />
      )}

      {medications.length === 0 && editing !== "new" && (
        <div className="text-center py-12">
          <Pill className="w-12 h-12 text-muted mx-auto mb-3 opacity-30" />
          <h3 className="font-semibold mb-1">No medications yet</h3>
          {canAdd && <p className="text-sm text-muted">Add a medicine to start tracking its doses.</p>}
        </div>
      )}

      {medications.map((med) => {
        if (editing === med.id) {
          return <MedicationEditor key={med.id} circleId={circleId} existing={med} onDone={() => setEditing(null)} onChanged={onChanged} />;
        }
        const { scheduled, other } = dosesFor(med, logs, day, minutesNow);
        const gap = scheduleGap(med);
        const asNeeded = med.frequency === AS_NEEDED;

        return (
          <section key={med.id} aria-label={med.name} className="bg-card rounded-xl border border-card-border p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold">
                  {med.name}{" "}
                  <span className="text-xs font-normal text-muted bg-muted-light px-2 py-0.5 rounded-full">{med.dosage}</span>
                </h3>
                <p className="text-sm text-muted mt-0.5">
                  {med.frequency}
                  {med.frequency === WEEKLY && med.weekday != null && ` on ${WEEKDAYS[med.weekday]}`}
                </p>
                {med.notes && <p className="text-xs text-muted mt-1 italic">{med.notes}</p>}
              </div>
              <button onClick={() => setEditing(med.id)} aria-label={`Edit ${med.name}`} className="text-sm text-primary font-medium cursor-pointer">
                Edit
              </button>
            </div>

            {gap && (
              <p className="text-sm bg-orange-50 text-orange-700 rounded-lg px-3 py-2 mt-3">
                <AlertTriangle className="w-4 h-4 inline mr-1" />
                {gap} Tap Edit to fix it.
              </p>
            )}

            <ul className="mt-3 divide-y divide-card-border">
              {scheduled.map(({ time, log, state }) => (
                <li key={time} className="flex items-center gap-3 py-2.5">
                  <span className="text-sm font-medium w-20 shrink-0">{formatClock(time)}</span>
                  <span className={`text-sm flex-1 ${state === "taken" ? "text-green-700" : state === "late" || state === "missed" ? "text-accent-red" : "text-muted"}`}>
                    {log?.status === "taken" ? (
                      <><Check className="w-4 h-4 inline mr-1" />Taken, {log.loggedBy} at {formatTimeOfDay(log.loggedAt, timeZone)}</>
                    ) : state === "late" ? (
                      <><AlertTriangle className="w-4 h-4 inline mr-1" />Not confirmed</>
                    ) : state === "pending" ? (
                      <><Clock className="w-4 h-4 inline mr-1" />Pending</>
                    ) : state === "missed" ? "Missed" : "Skipped"}
                  </span>
                  {log ? (
                    <button disabled={busy} onClick={() => undo(med, log)} aria-label={`Undo ${med.name} ${formatClock(time)}`} className="text-sm text-muted font-medium disabled:opacity-50 cursor-pointer">
                      Undo
                    </button>
                  ) : canAdd && (
                    <button disabled={busy} onClick={() => take(med, time)} aria-label={`Mark ${med.name} ${formatClock(time)} taken`} className="px-3 py-1.5 rounded-lg border border-primary text-primary text-sm font-medium disabled:opacity-50 cursor-pointer">
                      Mark taken
                    </button>
                  )}
                </li>
              ))}
              {other.map((log) => (
                <li key={log.id} className="flex items-center gap-3 py-2.5">
                  <span className="text-sm flex-1 text-green-700">
                    <Check className="w-4 h-4 inline mr-1" />
                    {log.doseTime ? `${formatClock(log.doseTime)} dose ${log.status}` : capitalize(log.status)}, {log.loggedBy} at {formatTimeOfDay(log.loggedAt, timeZone)}
                    {!asNeeded && <span className="text-muted"> (not matched to a time above)</span>}
                  </span>
                  <button disabled={busy} onClick={() => undo(med, log)} aria-label={`Undo ${med.name} recorded at ${formatTimeOfDay(log.loggedAt, timeZone)}`} className="text-sm text-muted font-medium disabled:opacity-50 cursor-pointer">
                    Undo
                  </button>
                </li>
              ))}
              {asNeeded && (
                <li className="flex items-center gap-3 py-2.5">
                  <span className="text-sm text-muted flex-1">{other.length === 0 ? "None recorded today" : `${other.length} recorded today`}</span>
                  {canAdd && (
                    <button disabled={busy} onClick={() => take(med, null)} aria-label={`Record a dose of ${med.name}`} className="px-3 py-1.5 rounded-lg border border-primary text-primary text-sm font-medium disabled:opacity-50 cursor-pointer">
                      Record a dose
                    </button>
                  )}
                </li>
              )}
              {!asNeeded && scheduled.length === 0 && other.length === 0 && (
                <li className="text-sm text-muted py-2.5">Not due today</li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function MedicationEditor({ circleId, existing, onDone, onChanged }: {
  circleId: string;
  existing?: Medication;
  onDone: () => void;
  onChanged: () => Promise<void>;
}) {
  const [value, setValue] = useState<MedicationInput>(existing ?? EMPTY_MEDICATION);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);

  const save = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError("Not saved. Check your connection and try again.");
      setBusy(false);
      return;
    }
    await onChanged();
    onDone();
  };

  const handleSave = () => {
    const problem = medicationProblem(value);
    if (problem) return setError(problem);
    save(async () => {
      const { addMedications, updateMedication } = await import("@/lib/queries");
      return existing ? updateMedication(existing.id, value) : addMedications(circleId, [value]);
    });
  };

  const handleStop = () =>
    save(async () => {
      const { stopMedication } = await import("@/lib/queries");
      return stopMedication(existing!.id);
    });

  return (
    <div className="bg-card rounded-xl border border-primary/40 p-4">
      <h3 className="font-semibold mb-3">{existing ? `Edit ${existing.name}` : "Add a medicine"}</h3>
      <MedicationFields value={value} onChange={setValue} />
      {error && <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2 mt-3">{error}</p>}
      <div className="flex flex-wrap gap-2 mt-4">
        <button onClick={onDone} disabled={busy} className="px-4 py-2 rounded-lg border border-card-border text-sm font-medium cursor-pointer">Cancel</button>
        <button onClick={handleSave} disabled={busy} className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
          {busy ? "Saving..." : "Save"}
        </button>
        {existing && !confirmStop && (
          <button onClick={() => setConfirmStop(true)} disabled={busy} className="ml-auto px-4 py-2 text-sm text-accent-red font-medium cursor-pointer">Stop this medicine</button>
        )}
      </div>
      {existing && confirmStop && (
        <div className="mt-3 bg-accent-red-light/50 rounded-lg p-3">
          <p className="text-sm mb-3">Stop tracking {existing.name}? It leaves the schedule and the emergency card. Past entries are kept.</p>
          <button onClick={handleStop} disabled={busy} className="px-4 py-2 rounded-lg bg-accent-red text-white text-sm font-medium disabled:opacity-50 cursor-pointer">Yes, stop it</button>
        </div>
      )}
    </div>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
