"use client";

import { useSyncExternalStore } from "react";
import { US_TIME_ZONES, deviceTimeZone } from "@/lib/dates";

const never = () => () => {};

/** The viewer's own time zone. The server doesn't know it, so the first render uses Eastern. */
export function useDeviceTimeZone(): string {
  return useSyncExternalStore(never, deviceTimeZone, () => "America/New_York");
}

export function TimeZoneSelect({ id, value, onChange, disabled }: {
  id: string; value: string; onChange: (value: string) => void; disabled?: boolean;
}) {
  const us = new Set(US_TIME_ZONES.map((z) => z.value));
  // Servers and browsers can know different zones, so list them only in the browser.
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const others = inBrowser ? Intl.supportedValuesOf("timeZone").filter((z) => !us.has(z)) : [];
  if (!us.has(value) && !others.includes(value)) others.unshift(value);

  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="w-full px-4 py-3 rounded-xl border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
    >
      <optgroup label="United States">
        {US_TIME_ZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
      </optgroup>
      <optgroup label="Other time zones">
        {others.map((z) => <option key={z} value={z}>{z.replaceAll("_", " ")}</option>)}
      </optgroup>
    </select>
  );
}
