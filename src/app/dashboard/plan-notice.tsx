import Link from "next/link";
import { PRICE, planDate, type Billing } from "@/lib/plan";
import type { CareCircle } from "@/lib/types";

/** Says nothing while there is nothing to do. */
export function PlanNotice({ billing, circle }: { billing: Billing; circle: CareCircle }) {
  const payer = circle.members.find((m) => m.id === circle.createdBy)?.name ?? "the person who created this circle";

  if (billing.state === "ended") {
    return (
      <Notice action={billing.isPayer ? `Continue for ${PRICE} a month` : null}>
        <strong>The free trial has ended.</strong> Everything is still here to read and download, and you can still update the emergency card. New doses, medicines and check-ins can&apos;t be added
        {billing.isPayer ? " until you subscribe." : ` until ${payer} subscribes. You don't pay anything.`}
      </Notice>
    );
  }
  if (!billing.isPayer) return null;
  if (billing.state === "past_due") {
    return <Notice action="Update your card">Your last payment didn&apos;t go through. Everything still works for now.</Notice>;
  }
  if (billing.state === "trial" && billing.remind) {
    return (
      <Notice action="See the plan">
        Your free trial ends on {planDate(billing.trialEndsAt!)}. To keep adding entries after that, it&apos;s {PRICE} a month. You won&apos;t be charged unless you subscribe.
      </Notice>
    );
  }
  return null;
}

function Notice({ children, action }: { children: React.ReactNode; action: string | null }) {
  return (
    <div role="status" className="mb-4 bg-primary-light text-primary-dark rounded-xl px-4 py-3 text-sm">
      <p>{children}</p>
      {action && <Link href="/subscribe" className="inline-block mt-2 bg-primary text-white px-4 py-2 rounded-full font-medium">{action}</Link>}
    </div>
  );
}
