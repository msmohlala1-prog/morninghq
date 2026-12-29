// Set this once the mailbox exists and has been tested. Never list an address on a
// domain we don't own: people will send private health questions to it.
const SUPPORT_EMAIL: string | null = null;

export function ContactDetails() {
  if (SUPPORT_EMAIL) {
    return <p className="mt-2 font-medium"><a href={`mailto:${SUPPORT_EMAIL}`} className="underline">{SUPPORT_EMAIL}</a></p>;
  }
  return (
    <p className="mt-2">
      MorningHQ is in a small test and our support address isn&apos;t ready yet. Until it is, contact
      the person who invited you to the test. You can download or delete your data yourself from the
      Account page in the app.
    </p>
  );
}
