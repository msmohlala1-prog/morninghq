"use client";

import { useState } from "react";
import Link from "next/link";
import { Sun } from "lucide-react";
import { rememberPasswordReset } from "@/lib/password-reset";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback`,
      });
      if (resetError) throw resetError;
      rememberPasswordReset();
      setSent(true);
    } catch {
      setError("We couldn't send the email. Wait a minute, then try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="max-w-sm w-full">
        <Link href="/" className="flex items-center gap-2 justify-center mb-8">
          <Sun className="w-8 h-8 text-primary" />
          <span className="text-xl font-semibold">MorningHQ</span>
        </Link>
        {sent ? (
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-2">Check your email</h1>
            <p className="text-muted text-sm">
              If <strong>{email}</strong> has an account, we sent it a link to choose a new password. Open it in this same browser.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold mb-1">Reset your password</h1>
              <p className="text-muted text-sm">We&apos;ll email you a link to choose a new one</p>
            </div>
            <label className="block">
              <span className="text-sm font-medium mb-1.5 block">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                className="w-full px-4 py-3 rounded-xl border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
            </label>
            {error && <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2">{error}</p>}
            <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary-dark transition-colors disabled:opacity-50 cursor-pointer">
              {busy ? "Sending..." : "Email me a link"}
            </button>
          </form>
        )}
        <p className="text-sm text-muted text-center mt-6">
          <Link href="/login" className="text-primary font-medium hover:text-primary-dark">Back to sign in</Link>
        </p>
      </div>
    </div>
  );
}
