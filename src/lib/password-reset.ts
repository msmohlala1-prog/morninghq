// Set when someone asks for a reset email, so the link in it leads to the
// new-password page. The link only works in the browser that asked for it.
export const PASSWORD_RESET_COOKIE = "password_reset";

export function rememberPasswordReset() {
  document.cookie = `${PASSWORD_RESET_COOKIE}=1; path=/; max-age=3600; samesite=lax; secure`;
}
