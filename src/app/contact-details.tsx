// Forwards to the owner's inbox through ImprovMX; tested 2026-12-29.
const SUPPORT_EMAIL = "support@morninghq.app";

export function ContactDetails() {
  return <p className="mt-2 font-medium"><a href={`mailto:${SUPPORT_EMAIL}`} className="underline">{SUPPORT_EMAIL}</a></p>;
}
