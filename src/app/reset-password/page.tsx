"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sun } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Your password isn't changed. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="max-w-sm w-full space-y-4">
        <div className="flex items-center gap-2 justify-center mb-8">
          <Sun className="w-8 h-8 text-primary" />
          <span className="text-xl font-semibold">MorningHQ</span>
        </div>
        <h1 className="text-2xl font-bold text-center">Choose a new password</h1>
        <label className="block">
          <span className="text-sm font-medium mb-1.5 block">New password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
            className="w-full px-4 py-3 rounded-xl border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
          />
          <span className="text-xs text-muted mt-1 block">At least 8 characters</span>
        </label>
        {error && <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2">{error}</p>}
        <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary-dark transition-colors disabled:opacity-50 cursor-pointer">
          {busy ? "Saving..." : "Save new password"}
        </button>
      </form>
    </div>
  );
}
