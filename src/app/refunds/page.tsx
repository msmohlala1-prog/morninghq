import Link from "next/link";
import { ContactDetails } from "../contact-details";
import { REFUND_DAYS } from "@/lib/plan";

export default function RefundPolicy() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 text-sm leading-relaxed text-foreground/80 space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2">Refund Policy</h1>
          <p className="text-muted">Last updated: December 29, 2026</p>
        </div>
        <p>
          MorningHQ is free while we&apos;re testing. This policy applies to every payment once <Link href="/pricing" className="underline">paid plans</Link> start.
        </p>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">{REFUND_DAYS}-day refunds</h2>
          <p>You can ask for a full refund within {REFUND_DAYS} days of any payment, including a renewal. You don&apos;t need to give a reason.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">How to ask</h2>
          <p>
            Paddle, our payment company, handles payments and refunds. Go to <a href="https://paddle.net" className="underline">paddle.net</a>, find your payment with the email address you used, and ask for a refund. The link on your receipt works too. Refunds go back to the card or account you paid with.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Cancelling</h2>
          <p>
            Cancelling stops future payments, and your circle stays active until the end of the month you paid for. A refund and a cancellation are separate, so cancel as well if you don&apos;t want the subscription to renew. This policy doesn&apos;t limit any rights the law gives you.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Questions</h2>
          <ContactDetails />
        </section>
      </div>
    </div>
  );
}
