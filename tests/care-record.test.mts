import { test } from "node:test";
import assert from "node:assert/strict";
import { careRecord, type ExportedData } from "../src/lib/care-record.ts";

const data: ExportedData = {
  exported_at: "2026-12-29T01:00:00Z",
  profiles: [{ id: "u1", full_name: "Ann", email: "ann@example.com", created_at: "2026-12-01T12:00:00Z" }],
  care_circles: [{ id: "circle-id", name: "Mum's Care Circle", recipient_name: "Mum", recipient_age: 80, conditions: ["Arthritis"], time_zone: "America/New_York" }],
  circle_members: [{ id: "x", circle_id: "circle-id", user_id: "u1", role: "admin" }],
  medications: [
    { id: "med-id", circle_id: "circle-id", name: "Metformin", dosage: "500mg", frequency: "Twice daily", times: ["20:00", "08:00"], active: true },
    { id: "old", circle_id: "circle-id", name: "Aspirin", dosage: "1", frequency: "Weekly", times: ["08:00"], weekday: null, active: false },
  ],
  medication_logs: [{ id: "l", circle_id: "circle-id", medication_id: "med-id", status: "taken", log_date: "2026-12-28", dose_time: "20:00", logged_at: "2026-12-29T01:00:00Z", logged_by: "gone", undone_at: "2026-12-29T01:05:00Z", undone_by: "u1" }],
  check_ins: [], emergency_info: [], consents: [], reminder_devices: [],
};
const text = (d: ExportedData) => JSON.stringify(careRecord(d, "u1", "Africa/Johannesburg").content);

test("the care record reads in plain words, in the circle's own time", () => {
  const out = text(data);
  for (const words of ["Prepared Dec 28, 2026, 8:00 PM", "8:00 AM, 8:00 PM", "Mon, Dec 28, 2026", "Former member", "Undone by Ann", "Stopped medicines", "no day chosen"]) {
    assert.ok(out.includes(words), words);
  }
  for (const id of ["circle-id", "med-id", "null", "undefined"]) assert.ok(!out.includes(id), id);
});

test("the care record says so when it can't draw a character", () => {
  assert.ok(!text(data).includes("empty boxes"));
  assert.ok(text({ ...data, check_ins: [{ circle_id: "circle-id", mood: "good", energy: "low", pain: "none", notes: "好 😊", created_at: "2026-12-28T12:00:00Z" }] }).includes("empty boxes"));
});
