/**
 * Opens a page with a full load. Use it whenever someone has just signed in or out:
 * Next.js remembers where a link led before, so its router can keep a signed-out
 * person on the dashboard, where nothing they enter can be saved.
 */
export function openPage(path: string) {
  window.location.replace(path);
}
