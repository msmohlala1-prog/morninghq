"use client";

import { useState, Suspense } from "react";
import { Sun, Users, ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { forgetInvite, rememberInvite } from "@/lib/pending-invite";

export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      }
    >
      <InviteContent />
    </Suspense>
  );
}

function InviteContent() {
  const params = useParams();
  const token = params.token as string;
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");

  const handleAccept = async () => {
    setLoading(true);
    setError("");
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();

      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        rememberInvite(token);
        router.push("/signup");
        return;
      }

      const { data: result, error: acceptError } = await supabase.rpc("accept_invite", {
        invite_token: token,
      });
      if (acceptError) throw acceptError;

      forgetInvite();
      if (result === "joined" || result === "already_member") {
        setAccepted(true);
      } else if (result === "expired") {
        setError("This invite has expired. Ask your family member for a new link.");
      } else {
        setError("This invite isn't valid or has already been used. Ask your family member for a new link.");
      }
    } catch {
      setError("We couldn't add you to the circle. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  if (accepted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-sm w-full text-center">
          <div className="w-16 h-16 bg-accent-green-light rounded-full flex items-center justify-center mx-auto mb-4">
            <Users className="w-8 h-8 text-accent-green" />
          </div>
          <h1 className="text-2xl font-bold mb-2">You&apos;re in!</h1>
          <p className="text-muted text-sm mb-6">
            You&apos;ve joined the care circle. You can now see medications,
            check-ins, and emergency info.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-xl font-semibold hover:bg-primary-dark transition-colors"
          >
            Go to Dashboard
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="max-w-sm w-full text-center">
        <div className="flex items-center gap-2 justify-center mb-8">
          <Sun className="w-8 h-8 text-primary" />
          <span className="text-xl font-semibold">MorningHQ</span>
        </div>

        <div className="bg-card rounded-2xl border border-card-border p-8 mb-6">
          <div className="w-14 h-14 bg-primary-light rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Users className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-xl font-bold mb-2">You&apos;ve been invited</h1>
          <p className="text-muted text-sm mb-6">
            Someone has invited you to join their care circle on MorningHQ.
            You&apos;ll be able to track medications, log check-ins, and
            coordinate care together.
          </p>

          {error && (
            <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2 mb-4">{error}</p>
          )}

          <button
            onClick={handleAccept}
            disabled={loading}
            className="w-full py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary-dark transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Joining..." : "Accept Invite"}
          </button>
        </div>

        <p className="text-xs text-muted">
          We&apos;ll ask you to agree to our <Link href="/terms" className="underline">Terms of Service</Link> and{" "}
          <Link href="/privacy" className="underline">Privacy Policy</Link> before you see anything.
        </p>
      </div>
    </div>
  );
}
