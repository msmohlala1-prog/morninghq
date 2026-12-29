"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { PRICE, isPaid, planDate, type Billing } from "@/lib/plan";
import type { AccountSummary } from "@/lib/queries";

type OwnCircle = AccountSummary["ownCircles"][number] & { billing: Billing };

export default function SubscribePage() {
  const [email, setEmail] = useState("");
  const [circles, setCircles] = useState<OwnCircle[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const load = useCallback(
    () =>
      import("@/lib/queries")
        .then(async (q) => {
          const account = await q.getAccount();
          const billing = await Promise.all(account.ownCircles.map((c) => q.getBilling(c.id)));
          setEmail(account.email);
          setCircles(account.ownCircles.map((c, i) => ({ ...c, billing: billing[i] })));
          setLoadFailed(false);
        })
        .catch((err) => { console.error("Subscription load error:", err); setLoadFailed(true); }),
    []
  );

  useEffect(() => { load(); }, [load]);

  if (!circles) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4 text-center">
        {loadFailed ? (
          <div>
            <h1 className="text-lg font-semibold mb-4">We couldn&apos;t load your subscription</h1>
            <button onClick={load} className="bg-primary text-white px-5 py-2.5 rounded-full text-sm font-medium cursor-pointer">Try again</button>
          </div>
        ) : (
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <main className="max-w-xl mx-auto px-4 py-8 space-y-4">
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <h1 className="text-2xl font-bold">Subscription</h1>
        {circles.length === 0 && (
          <p className="text-sm text-muted">You haven&apos;t created a care circle, so there is nothing for you to pay. The person who creates a circle pays for everyone in it.</p>
        )}
        {circles.map((c) => <CirclePlan key={c.id} circle={c} email={email} onChanged={load} />)}
        <p className="text-sm text-muted">
          <Link href="/pricing" className="underline">Pricing</Link> &middot; <Link href="/refunds" className="underline">Refunds</Link> &middot; <Link href="/terms" className="underline">Terms of Service</Link>
        </p>
      </main>
    </div>
  );
}

function CirclePlan({ circle, email, onChanged }: { circle: OwnCircle; email: string; onChanged: () => Promise<void> }) {
  const { billing } = circle;
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  // Seconds since the payment, while waiting to hear about it from Paddle.
  const [waited, setWaited] = useState<number | null>(null);
  const waiting = waited !== null && !isPaid(billing);

  useEffect(() => {
    if (!waiting || waited >= 120) return;
    const timer = setTimeout(() => onChanged().then(() => setWaited(waited + 3)), 3_000);
    return () => clearTimeout(timer);
  }, [waiting, waited, onChanged]);

  const handleContinue = async () => {
    setOpening(true);
    setError("");
    try {
      const { openCheckout } = await import("@/lib/checkout");
      await openCheckout(billing.checkout!, circle.id, email, () => setWaited(0));
    } catch (err) {
      console.error("Checkout error:", err);
      setError("The payment page didn't open, and you haven't been charged. Check your connection, turn off any ad blocker for this page, and try again.");
    } finally {
      setOpening(false);
    }
  };

  return (
    <section className="bg-card rounded-xl border border-card-border p-4">
      <h2 className="font-semibold mb-1">{circle.name}</h2>
      {waiting ? (
        <p role="status" className="text-sm">
          {waited < 120
            ? "Thank you. We're confirming your payment, which usually takes a few seconds."
            : "Your payment went through, but we haven't had confirmation yet. Please don't pay again. This page will show it once it arrives."}
        </p>
      ) : (
        <>
          <p className="text-sm text-muted">{describe(billing)}</p>
          {billing.checkout && (
            <div className="mt-4">
              <p className="text-sm mb-3">
                <strong>{PRICE} a month</strong>, plus sales tax where it applies. You&apos;re charged today, and it renews every month until you cancel. You can cancel online at any time. Everyone you invite joins free.
              </p>
              <button onClick={handleContinue} disabled={opening} className="bg-primary text-white px-5 py-2.5 rounded-full text-sm font-medium hover:bg-primary-dark disabled:opacity-50 cursor-pointer">
                {opening ? "Opening..." : `Subscribe for ${PRICE} a month`}
              </button>
              <p className="text-xs text-muted mt-3">
                Paddle, our payment company, takes the payment. MorningHQ never sees your card number, and Paddle never sees anyone&apos;s health information.
              </p>
            </div>
          )}
          {billing.portalUrl && (
            <div className="mt-3">
              <a href={billing.portalUrl} target="_blank" rel="noreferrer" className="text-sm text-primary font-medium">
                {billing.state === "past_due" ? "Update your card" : "Manage or cancel"}
              </a>
              <p className="text-xs text-muted mt-1">Opens Paddle. Sign in there with the email address you paid with.</p>
            </div>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2 mt-3">{error}</p>}
    </section>
  );
}

function describe(b: Billing) {
  switch (b.state) {
    case "off": return "Subscriptions aren't open yet, so there is nothing to pay and nothing in your circle is limited.";
    case "free": return "This circle is free.";
    case "not_started": return "Your free trial starts when you add the first medicine.";
    case "trial": return `Your free trial runs until ${planDate(b.trialEndsAt!)}.`;
    case "ended": return "Your free trial has ended. Everything your family recorded is still here.";
    case "past_due": return "Your last payment didn't go through. The circle still works while Paddle tries again.";
    case "paid":
      if (b.cancelsAt) return `Cancelled. The circle stays active until ${planDate(b.cancelsAt)}, and you won't be charged again.`;
      return b.paidUntil ? `Active. It renews on ${planDate(b.paidUntil)}.` : "Active.";
  }
}
