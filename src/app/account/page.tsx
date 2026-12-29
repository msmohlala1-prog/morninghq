"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { deviceTimeZone } from "@/lib/dates";
import { openPage } from "@/lib/open-page";
import type { AccountSummary } from "@/lib/queries";

type Pending = { kind: "circle"; id: string } | { kind: "account" };

export default function AccountPage() {
  const [account, setAccount] = useState<AccountSummary | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(
    () =>
      import("@/lib/queries")
        .then((q) => q.getAccount())
        .then((a) => { setAccount(a); setLoadFailed(false); })
        .catch((err) => { console.error("Account load error:", err); setLoadFailed(true); }),
    []
  );

  useEffect(() => { load(); }, [load]);

  const ask = (next: Pending | null) => {
    setPending(next);
    setTyped("");
    setError("");
    setNotice("");
  };

  const run = async (work: () => Promise<void>, failure: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
    } catch (err) {
      console.error("Account error:", err);
      const { isStillPaying } = await import("@/lib/queries");
      setError(isStillPaying(err) ? "Cancel your subscription first, so that you aren't charged again. Then come back and delete." : failure);
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = (as: "pdf" | "json") =>
    run(async () => {
      const { exportMyData } = await import("@/lib/queries");
      const { userId, data } = await exportMyData();
      const file = as === "json"
        ? new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
        : await import("@/lib/care-record").then((r) => r.careRecordPdf(data, userId, deviceTimeZone()));
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = as === "json" ? "morninghq-data.json" : "MorningHQ care record.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setNotice("Your download is ready. The file holds private health information, so keep it somewhere safe.");
    }, "We couldn't prepare your download. Check your connection and try again.");

  const handleDeleteCircle = (id: string, name: string) =>
    run(async () => {
      const { deleteCircle } = await import("@/lib/queries");
      await deleteCircle(id);
      setPending(null);
      setNotice(`${name} is deleted.`);
      await load();
    }, `We couldn't delete ${name}. Check your connection and try again.`);

  const handleDeleteAccount = () =>
    run(async () => {
      const { deleteMyAccount } = await import("@/lib/queries");
      await deleteMyAccount();
      openPage("/");
    }, "We couldn't delete your account. Check your connection and try again.");

  if (!account) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4 text-center">
        {loadFailed ? (
          <div>
            <h1 className="text-lg font-semibold mb-4">We couldn&apos;t load your account</h1>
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
        <div>
          <h1 className="text-2xl font-bold">Account and data</h1>
          <p className="text-sm text-muted">{account.email}</p>
        </div>

        {notice && <p role="status" className="text-sm bg-accent-green-light rounded-lg px-3 py-2">{notice}</p>}
        {error && <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2">{error}</p>}

        <section className="bg-card rounded-xl border border-card-border p-4">
          <h2 className="font-semibold text-sm mb-1">Download your data</h2>
          <p className="text-sm text-muted mb-3">
            A document you can read, print or share with a doctor. It has your details and everything in your care circles: medicines, dose history, check-ins and emergency details.
          </p>
          <button onClick={() => handleDownload("pdf")} disabled={busy} className="bg-primary text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-primary-dark disabled:opacity-50 cursor-pointer">
            Download PDF
          </button>
          <p className="text-xs text-muted mt-3">
            Moving to another app?{" "}
            <button onClick={() => handleDownload("json")} disabled={busy} className="underline cursor-pointer">Download the data file</button>
          </p>
        </section>

        {account.ownCircles.length > 0 && (
          <section className="bg-card rounded-xl border border-card-border p-4">
            <h2 className="font-semibold text-sm mb-1">Subscription</h2>
            <p className="text-sm text-muted mb-3">See your plan, or change or cancel it.</p>
            <Link href="/subscribe" className="text-sm text-primary font-medium">Open subscription</Link>
          </section>
        )}

        {account.ownCircles.map((c) => (
          <section key={c.id} className="bg-card rounded-xl border border-card-border p-4">
            <h2 className="font-semibold text-sm mb-1">Delete {c.name}</h2>
            <p className="text-sm text-muted mb-3">
              Removes all of {c.recipientName}&apos;s information for everyone in the circle. Your account stays.
            </p>
            {pending?.kind === "circle" && pending.id === c.id ? (
              <Confirm typed={typed} onTyped={setTyped} busy={busy} label="Delete circle" onCancel={() => ask(null)} onConfirm={() => handleDeleteCircle(c.id, c.name)} />
            ) : (
              <button onClick={() => ask({ kind: "circle", id: c.id })} disabled={busy} className="text-sm text-accent-red font-medium cursor-pointer">
                Delete this circle
              </button>
            )}
          </section>
        ))}

        <section className="bg-card rounded-xl border border-card-border p-4">
          <h2 className="font-semibold text-sm mb-1">Delete your account</h2>
          <p className="text-sm text-muted mb-3">
            Removes your sign-in and profile
            {account.ownCircles.length > 0 && <>, and deletes {account.ownCircles.map((c) => c.name).join(", ")} for everyone</>}
            . Anything you recorded in another family&apos;s circle stays with them, without your name.
          </p>
          {pending?.kind === "account" ? (
            <Confirm typed={typed} onTyped={setTyped} busy={busy} label="Delete account" onCancel={() => ask(null)} onConfirm={handleDeleteAccount} />
          ) : (
            <button onClick={() => ask({ kind: "account" })} disabled={busy} className="text-sm text-accent-red font-medium cursor-pointer">
              Delete my account
            </button>
          )}
        </section>

        <p className="text-sm text-muted">
          <Link href="/privacy" className="underline">Privacy Policy</Link> &middot; <Link href="/terms" className="underline">Terms of Service</Link>
        </p>
      </main>
    </div>
  );
}

function Confirm({ typed, onTyped, busy, label, onCancel, onConfirm }: {
  typed: string; onTyped: (v: string) => void; busy: boolean; label: string; onCancel: () => void; onConfirm: () => void;
}) {
  return (
    <div className="bg-accent-red-light/50 rounded-lg p-3">
      <label className="text-sm block mb-3">
        This can&apos;t be undone. Download your data first if you want a copy. Type <strong>DELETE</strong> to confirm.
        <input
          value={typed}
          onChange={(e) => onTyped(e.target.value)}
          autoComplete="off"
          className="mt-2 w-full px-3 py-2 rounded-lg border border-card-border bg-card text-sm"
        />
      </label>
      <div className="flex gap-2">
        <button onClick={onCancel} disabled={busy} className="px-4 py-2 rounded-lg border border-card-border bg-card text-sm font-medium cursor-pointer">Cancel</button>
        <button onClick={onConfirm} disabled={busy || typed.trim().toUpperCase() !== "DELETE"} className="px-4 py-2 rounded-lg bg-accent-red text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
          {busy ? "Deleting..." : label}
        </button>
      </div>
    </div>
  );
}
