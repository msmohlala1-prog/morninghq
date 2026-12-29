"use client";

import { useState } from "react";
import Link from "next/link";
import { Sun } from "lucide-react";
import { PermissionCheckbox, TermsCheckbox } from "../consent-fields";
import type { ConsentKind } from "@/lib/queries";
import type { CareCircle } from "@/lib/types";

/** Shown instead of the circle until everything it needs has been agreed to. */
export function ConsentGate({ circle, missing, onAgreed, onSignOut }: {
  circle: CareCircle;
  missing: ConsentKind[];
  onAgreed: () => void;
  onSignOut: () => void;
}) {
  const [terms, setTerms] = useState(false);
  const [permission, setPermission] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const ready = (terms || !missing.includes("terms")) && (permission || !missing.includes("recipient_permission"));

  const handleAgree = async () => {
    setSaving(true);
    setError("");
    try {
      const { recordConsents } = await import("@/lib/queries");
      await recordConsents(circle.id, missing);
      onAgreed();
    } catch (err) {
      console.error("Consent error:", err);
      setError("We couldn't save this. Check your connection and try again.");
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full">
        <div className="flex items-center gap-2 justify-center mb-8">
          <Sun className="w-6 h-6 text-primary" />
          <span className="font-semibold">MorningHQ</span>
        </div>
        <h1 className="text-2xl font-bold text-center mb-2">Before you open {circle.name}</h1>
        <p className="text-muted text-sm text-center mb-6">
          This circle holds private health information. Please confirm the following.
        </p>
        <div className="bg-card rounded-xl border border-card-border p-4 space-y-4">
          {missing.includes("terms") && <TermsCheckbox checked={terms} onChange={setTerms} />}
          {missing.includes("recipient_permission") && (
            <PermissionCheckbox name={circle.recipientName} checked={permission} onChange={setPermission} />
          )}
        </div>
        {error && <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2 mt-4">{error}</p>}
        <button
          onClick={handleAgree}
          disabled={!ready || saving}
          className="w-full mt-6 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary-dark transition-colors disabled:opacity-30 cursor-pointer"
        >
          {saving ? "Saving..." : "Agree and continue"}
        </button>
        <div className="flex justify-center gap-6 mt-4 text-sm text-muted">
          <button onClick={onSignOut} className="hover:text-foreground cursor-pointer">Sign out</button>
          <Link href="/account" className="hover:text-foreground">Download or delete my data</Link>
        </div>
      </div>
    </div>
  );
}
