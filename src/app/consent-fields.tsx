"use client";

import Link from "next/link";

export function TermsCheckbox({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <Box checked={checked} onChange={onChange}>
      I&apos;m 18 or older, and I agree to the{" "}
      <Link href="/terms" target="_blank" className="underline">Terms of Service</Link> and{" "}
      <Link href="/privacy" target="_blank" className="underline">Privacy Policy</Link>.
    </Box>
  );
}

export function PermissionCheckbox({ name, checked, onChange }: { name: string; checked: boolean; onChange: (v: boolean) => void }) {
  const who = name.trim() || "The person I'm caring for";
  return (
    <Box checked={checked} onChange={onChange}>
      {who} agrees to MorningHQ storing their health information (conditions, medicines, check-ins and
      emergency details) and showing it to the people I invite, or I have the legal authority to agree for them.
    </Box>
  );
}

function Box({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-3 text-sm cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-5 h-5 shrink-0 accent-primary"
      />
      <span>{children}</span>
    </label>
  );
}
