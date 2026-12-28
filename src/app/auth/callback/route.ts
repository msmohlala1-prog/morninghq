import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { PENDING_INVITE_COOKIE, isInviteToken } from "@/lib/pending-invite";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const token = (await cookies()).get(PENDING_INVITE_COOKIE)?.value;
      // The dashboard sends people without a circle on to onboarding.
      const next = isInviteToken(token) ? `/invite/${token}` : "/dashboard";
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}
