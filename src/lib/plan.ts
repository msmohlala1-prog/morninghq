// What the pages say about the plan. The amount charged is set in Paddle, and the length
// of the trial in the database (private.billing_settings), so change them together.
export const PRICE = "$9.99";
export const TRIAL_DAYS = 7;
export const REFUND_DAYS = 14;

export type PlanState = "off" | "free" | "not_started" | "trial" | "ended" | "paid" | "past_due";

export interface Billing {
  state: PlanState;
  /** Whether the signed-in person created the circle, and so is the one who pays. */
  isPayer: boolean;
  trialEndsAt: string | null;
  /** The trial is close enough to its end to mention it. */
  remind: boolean;
  paidUntil: string | null;
  cancelsAt: string | null;
  portalUrl: string | null;
  checkout: { environment: "sandbox" | "production"; token: string; price_id: string } | null;
}

export const isPaid = (b: Billing) => b.state === "paid" || b.state === "past_due";

/** "Tuesday, January 5" on the viewer's own calendar. */
export const planDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
