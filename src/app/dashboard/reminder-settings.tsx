"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import type { ReminderState } from "@/lib/push";

const NOTES: Partial<Record<ReminderState, string>> = {
  blocked: "Notifications are blocked for MorningHQ on this device. Allow them in your browser or phone settings, then come back.",
  install: "On an iPhone or iPad, first add MorningHQ to your Home Screen: tap Share, then Add to Home Screen. Open it from there to turn reminders on.",
  unsupported: "This browser can't show reminders. Try Chrome, Edge, Firefox or Safari.",
};

export function ReminderSettings({ circleId, recipientName }: { circleId: string; recipientName: string }) {
  const [state, setState] = useState<ReminderState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    import("@/lib/push")
      .then((p) => p.getReminderState(circleId))
      .then(setState)
      .catch((err) => console.error("Reminder state error:", err));
  }, [circleId]);

  const change = async () => {
    setBusy(true);
    setMessage("");
    try {
      const { turnOnReminders, turnOffReminders } = await import("@/lib/push");
      if (state === "on") {
        await turnOffReminders();
        setState("off");
      } else {
        const result = await turnOnReminders(circleId);
        if (result === "not_ready") setMessage("Reminders aren't ready yet. Try again in 10 minutes.");
        else setState(result);
      }
    } catch (err) {
      console.error("Reminder error:", err);
      setMessage(state === "on" ? "Reminders are still on. Check your connection and try again." : "Reminders aren't on. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!state) return null;
  const note = NOTES[state];

  return (
    <section className="bg-card rounded-xl border border-card-border p-4 mt-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <Bell className="w-4 h-4 text-primary" /> Missed-dose reminders {state === "on" ? "are on" : "are off"}
        </h3>
        {!note && (
          <button onClick={change} disabled={busy} className="text-sm text-primary font-medium shrink-0 disabled:opacity-50 cursor-pointer">
            {state === "on" ? "Turn off" : "Turn on"}
          </button>
        )}
      </div>
      <p className="text-sm text-muted mt-1">
        {note ?? `A notification on this device, only if nobody has recorded one of ${recipientName}'s doses an hour after it was due. No emails. This is just for you, so others choose for themselves.`}
      </p>
      {message && <p role="alert" className="text-sm text-accent-red mt-2">{message}</p>}
    </section>
  );
}
