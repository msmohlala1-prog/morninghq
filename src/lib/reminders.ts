import { formatClock } from "./dates.ts";

export type Reminder = {
  id: string; endpoint: string; p256dh: string; auth: string; circle_id: string;
  recipient_name: string; doses: number; first_time: string;
};

/** Shown on a locked phone, so it never names a medicine. */
export function reminderText(r: Pick<Reminder, "recipient_name" | "doses" | "first_time">) {
  return {
    title: r.doses === 1
      ? `${r.recipient_name}'s ${formatClock(r.first_time)} dose isn't recorded`
      : `${r.doses} of ${r.recipient_name}'s doses aren't recorded`,
    body: "Check with your family before anyone gives it.",
  };
}
