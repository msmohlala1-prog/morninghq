import { test } from "node:test";
import assert from "node:assert/strict";
import { dayIn, minutesIn, formatClock, formatDay } from "../src/lib/dates.ts";
import { reminderText } from "../src/lib/reminders.ts";
import { dosesFor, scheduleGap, timesFor } from "../src/lib/doses.ts";

const NY = "America/New_York", LA = "America/Los_Angeles";
const med = { id: "m", circleId: "c", name: "Med", dosage: "1", frequency: "Twice daily", times: ["20:00", "08:00"] };
const log = (doseTime: string | null, logDate = "2026-12-28") =>
  ({ id: "l" + doseTime, medicationId: "m", status: "taken" as const, loggedBy: "A", loggedAt: "", doseTime, logDate });

test("an evening dose belongs to that evening's date", () => {
  const evening = new Date("2026-12-29T01:00:00Z"); // 8 PM in New York, 5 PM in Los Angeles
  assert.equal(dayIn(NY, evening), "2026-12-28");
  assert.equal(minutesIn(NY, evening), 20 * 60);
  assert.equal(dayIn(LA, evening), "2026-12-28");
  assert.equal(dayIn(NY, new Date("2026-12-29T05:00:00Z")), "2026-12-29"); // midnight
});

test("days stay correct across both US clock changes", () => {
  assert.equal(dayIn(NY, new Date("2027-03-14T06:59:00Z")), "2027-03-14");
  assert.equal(minutesIn(NY, new Date("2027-03-14T07:00:00Z")), 3 * 60); // 2 AM is skipped
  assert.equal(dayIn(NY, new Date("2027-11-08T04:59:00Z")), "2027-11-07");
  assert.equal(dayIn(NY, new Date("2027-11-08T05:00:00Z")), "2027-11-08");
  assert.equal(dayIn("America/Phoenix", new Date("2027-07-01T06:59:00Z")), "2027-06-30");
});

test("each daily dose is tracked separately", () => {
  const { scheduled, other } = dosesFor(med, [log("08:00")], "2026-12-28", 21 * 60 + 1);
  assert.deepEqual(scheduled.map((d) => [d.time, d.state]), [["08:00", "taken"], ["20:00", "late"]]);
  assert.equal(other.length, 0);
});

test("yesterday's entry does not count for today", () => {
  const { scheduled } = dosesFor(med, [log("08:00", "2026-12-27")], "2026-12-28", 0);
  assert.ok(scheduled.every((d) => d.state === "pending"));
});

test("a dose recorded before the time was changed stays visible", () => {
  assert.equal(dosesFor(med, [log("09:00"), log(null)], "2026-12-28", 0).other.length, 2);
});

test("weekly and as-needed medicines", () => {
  const weekly = { ...med, frequency: "Weekly", times: ["08:00"], weekday: 1 }; // Monday
  assert.equal(dosesFor(weekly, [], "2026-12-28", 0).scheduled.length, 1);
  assert.equal(dosesFor(weekly, [], "2026-12-29", 0).scheduled.length, 0);
  assert.equal(dosesFor({ ...med, frequency: "As needed" }, [log(null)], "2026-12-28", 0).other.length, 1);
});

test("incomplete schedules are pointed out", () => {
  assert.match(scheduleGap({ ...med, times: ["08:00"] })!, /1 of 2/);
  assert.equal(scheduleGap(med), null);
  assert.deepEqual(timesFor("Twice daily", ["07:30"]), ["07:30", "20:00"]);
});

test("clock and day labels", () => {
  assert.equal(formatClock("00:15"), "12:15 AM");
  assert.equal(formatClock("12:00"), "12:00 PM");
  const now = new Date("2026-12-28T14:00:00Z"); // 9 AM in New York
  assert.equal(formatDay("2026-12-28T03:00:00Z", NY, now), "Yesterday"); // 10 PM the night before
});

test("a reminder says whose dose and when, but never which medicine", () => {
  assert.equal(reminderText({ recipient_name: "Sophia", doses: 1, first_time: "08:00" }).title, "Sophia's 8:00 AM dose isn't recorded");
  assert.equal(reminderText({ recipient_name: "Sophia", doses: 3, first_time: "08:00" }).title, "3 of Sophia's doses aren't recorded");
});
