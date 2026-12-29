// On our own address, Google sends people straight back to morninghq.app, so its
// sign-in screen names morninghq.app instead of our Supabase address. Supabase then
// checks Google's signed token. It is the same Google client, so accounts are the same.
const APP_ORIGIN = "https://morninghq.app";
const CLIENT_ID = "668836400745-v0r4h53qq3v5ubh1e9l7tbkon0n2p3ea.apps.googleusercontent.com";
const STORAGE_KEY = "google_sign_in";

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = () => toHex(crypto.getRandomValues(new Uint8Array(32)));

export async function startGoogleSignIn() {
  if (window.location.origin !== APP_ORIGIN) {
    // Previews and local copies aren't registered with Google, so go through Supabase.
    const { createClient } = await import("@/lib/supabase/client");
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
    return;
  }

  const state = randomHex();
  const nonce = randomHex();
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ state, nonce }));
  const hashedNonce = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce))));
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: `${APP_ORIGIN}/auth/google`,
    response_type: "id_token",
    scope: "openid email profile",
    prompt: "select_account",
    state,
    nonce: hashedNonce,
  })}`);
}

/** Finishes the sign-in with what Google put after the # in the address. Throws when it can't. */
export async function finishGoogleSignIn(hash: string) {
  const result = new URLSearchParams(hash.replace(/^#/, ""));
  const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as { state: string; nonce: string } | null;
  sessionStorage.removeItem(STORAGE_KEY);
  const token = result.get("id_token");
  // The state shows that this browser asked for this sign-in.
  if (!token || !saved || result.get("state") !== saved.state) throw new Error("Google sign-in was not completed");

  const { createClient } = await import("@/lib/supabase/client");
  const { error } = await createClient().auth.signInWithIdToken({ provider: "google", token, nonce: saved.nonce });
  if (error) throw error;
}
