// Remembers an invite while someone signs up or signs in, including through
// email confirmation and Google, so they return to it afterwards.
export const PENDING_INVITE_COOKIE = "pending_invite";

export function isInviteToken(token: string | undefined): token is string {
  return !!token && /^[a-zA-Z0-9]{8,64}$/.test(token);
}

export function rememberInvite(token: string) {
  if (!isInviteToken(token)) return;
  document.cookie = `${PENDING_INVITE_COOKIE}=${token}; path=/; max-age=86400; samesite=lax; secure`;
}

export function forgetInvite() {
  document.cookie = `${PENDING_INVITE_COOKIE}=; path=/; max-age=0; samesite=lax; secure`;
}

/** Where to send someone who has just signed in. */
export function pathAfterSignIn(fallback: string): string {
  const token = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${PENDING_INVITE_COOKIE}=`))
    ?.split("=")[1];
  return isInviteToken(token) ? `/invite/${token}` : fallback;
}
