import Link from "next/link";
import { PRICE, REFUND_DAYS, TRIAL_DAYS } from "@/lib/plan";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-background">
      <main className="max-w-xl mx-auto px-4 sm:px-6 py-12">
        <Link href="/" className="text-sm text-muted hover:text-foreground">MorningHQ</Link>
        <h1 className="text-3xl font-bold mt-2 mb-2">Pricing</h1>
        <p className="text-muted mb-8">
          MorningHQ is free while we&apos;re testing. This is what it will cost once paid plans start. We&apos;ll tell you in the app first, and you&apos;re only charged if you choose to subscribe.
        </p>
        <section className="bg-card rounded-2xl border border-card-border p-6">
          <h2 className="font-semibold">One plan for the whole family</h2>
          <p className="mt-2"><span className="text-4xl font-bold">{PRICE}</span> <span className="text-muted">a month per care circle, plus sales tax where it applies</span></p>
          <ul className="list-disc pl-5 mt-5 space-y-2 text-sm">
            <li>{TRIAL_DAYS} days free, starting when you add the first medicine. No card needed.</li>
            <li>The person who creates the circle pays. Everyone they invite joins free.</li>
            <li>Shared medicine schedule and dose history, with optional missed-dose reminders.</li>
            <li>Daily check-ins and a shared activity feed.</li>
            <li>An emergency card to show paramedics.</li>
            <li>Download everything as a PDF at any time.</li>
          </ul>
          <Link href="/signup" className="inline-block mt-6 bg-primary text-white px-6 py-3 rounded-full font-semibold hover:bg-primary-dark transition-colors">
            Create your care circle
          </Link>
        </section>
        <section className="mt-8 space-y-4 text-sm">
          <div>
            <h2 className="font-semibold">If you don&apos;t subscribe after the trial</h2>
            <p className="text-muted mt-1">Your family can still see and download everything and update the emergency card. You can&apos;t add new doses, medicines or check-ins until you subscribe.</p>
          </div>
          <div>
            <h2 className="font-semibold">Cancelling</h2>
            <p className="text-muted mt-1">The subscription renews every month until you cancel, which you can do online at any time. It then stays active until the end of the month you paid for. You can ask for a refund within {REFUND_DAYS} days of a payment: see our <Link href="/refunds" className="underline">refund policy</Link>.</p>
          </div>
        </section>
        <p className="text-sm text-muted mt-10">
          <Link href="/terms" className="underline">Terms of Service</Link> &middot; <Link href="/refunds" className="underline">Refund Policy</Link> &middot; <Link href="/privacy" className="underline">Privacy Policy</Link>
        </p>
      </main>
    </div>
  );
}
