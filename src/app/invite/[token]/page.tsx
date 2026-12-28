"use client";

import { useState, Suspense } from "react";
import { Sun, Users, ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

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
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const handleAccept = async () => {
    setLoading(true);
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();

      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        window.location.href = `/signup?next=/invite/${token}`;
        return;
      }

      const { data: invite } = await supabase
        .from("invites")
        .select("*")
        .eq("token", token)
        .eq("accepted", false)
        .single();

      if (!invite) {
        return;
      }

      await supabase.from("circle_members").insert({
        circle_id: invite.circle_id,
        user_id: user.id,
        role: "member",
      });

      await supabase
        .from("invites")
        .update({ accepted: true })
        .eq("id", invite.id);

      setAccepted(true);
    } catch {
      // Handle error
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

          <button
            onClick={handleAccept}
            disabled={loading}
            className="w-full py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary-dark transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Joining..." : "Accept Invite"}
          </button>
        </div>

        <p className="text-xs text-muted">
          By joining, you agree to our Terms of Service and Privacy Policy.
        </p>
      </div>
    </div>
  );
}
