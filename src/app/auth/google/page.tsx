"use client";

import { useEffect, useRef } from "react";
import { finishGoogleSignIn } from "@/lib/google-sign-in";
import { openPage } from "@/lib/open-page";
import { pathAfterSignIn } from "@/lib/pending-invite";

export default function GoogleReturnPage() {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // The token can only be used once.
    started.current = true;
    const { hash } = window.location;
    // Keep the token out of the browser's history.
    window.history.replaceState(null, "", window.location.pathname);
    finishGoogleSignIn(hash).then(
      // The dashboard sends people without a circle on to onboarding.
      () => openPage(pathAfterSignIn("/dashboard")),
      () => openPage("/login?error=google_failed"),
    );
  }, []);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <p role="status" className="text-muted text-sm">Signing you in...</p>
    </div>
  );
}
