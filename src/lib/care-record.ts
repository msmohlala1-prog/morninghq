// Turns the stored data into a document a family can read, print and hand to a doctor.
import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import { formatClock, formatTimeOfDay } from "./dates.ts";
import { AS_NEEDED, WEEKDAYS, WEEKLY } from "./doses.ts";

type Row = Record<string, unknown>;
export type ExportedData = { exported_at: string } & Record<
  | "profiles" | "care_circles" | "circle_members" | "medications" | "medication_logs"
  | "check_ins" | "emergency_info" | "consents" | "reminder_devices",
  Row[]
>;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v));
const list = (v: unknown) => (Array.isArray(v) ? v : []);
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const newestFirst = (key: string) => (a: Row, b: Row) => str(b[key]).localeCompare(str(a[key]));

const longDate = (day: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" })
    .format(new Date(`${day.slice(0, 10)}T00:00:00Z`));

/** What the document's font can draw. Anything else, such as emoji, prints as an empty box. */
const DRAWABLE = /^[\n\r\t\u0020-\u007e\u00a0-\u017f\u0384-\u03ce\u0400-\u045f\u1ea0-\u1ef9\u2010\u2011\u2013-\u2015\u2018-\u201e\u2020-\u2022\u2026\u20ac\u2122]*$/;

export function careRecord(data: ExportedData, userId: string, deviceTimeZone: string): TDocumentDefinitions {
  const names = new Map(data.profiles.map((p) => [p.id, str(p.full_name)]));
  const nameOf = (id: unknown) => names.get(id) || "Former member";
  const me = data.profiles.find((p) => p.id === userId);
  const moment = (iso: unknown, tz: string) => {
    const at = new Date(str(iso));
    const day = new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "short", day: "numeric", year: "numeric" }).format(at);
    return `${day}, ${formatTimeOfDay(str(iso), tz)}`;
  };

  const facts = (rows: [string, string][]): Content => ({
    layout: "noBorders",
    margin: [0, 0, 0, 4],
    table: { widths: [120, "*"], body: rows.map(([k, v]) => [{ text: k, style: "label" }, v || "Not entered"]) },
  });
  // The title is part of the table's heading, so it stays with the first row and repeats on later pages.
  const table = (title: string, widths: (string | number)[], head: string[], rows: string[][], empty: string): Content[] =>
    !rows.length ? section(title, [], empty) : [{
      margin: [0, 10, 0, 4],
      layout: {
        hLineWidth: (i) => (i < 2 || i === rows.length + 2 ? 0 : i === 2 ? 1.5 : 0.5),
        vLineWidth: () => 0,
        hLineColor: (i) => (i === 2 ? "#111827" : "#c4c4c4"),
        paddingLeft: (i) => (i === 0 ? 0 : 8),
        paddingRight: (i, node) => (i === (node.table.widths?.length ?? 0) - 1 ? 0 : 8),
      },
      table: {
        headerRows: 2,
        keepWithHeaderRows: 1,
        dontBreakRows: true,
        widths,
        body: [
          [{ text: title, style: "h2", margin: [0, 6, 0, 2], colSpan: head.length }, ...head.slice(1).map(() => ({ text: "" }))],
          head.map((text): TableCell => ({ text, style: "label" })),
          ...rows,
        ],
      },
    }];
  const section = (title: string, body: Content[], empty: string): Content[] => [
    { text: title, style: "h2" },
    ...(body.length ? body : [{ text: empty, style: "quiet" }]),
  ];

  const circle = (c: Row, index: number): Content[] => {
    const tz = str(c.time_zone) || deviceTimeZone;
    const here = (rows: Row[]) => rows.filter((r) => r.circle_id === c.id);
    const meds = here(data.medications);
    const emergency = here(data.emergency_info)[0];
    const logs = here(data.medication_logs)
      .sort((a, b) => str(b.log_date).localeCompare(str(a.log_date)) || str(b.logged_at).localeCompare(str(a.logged_at)));
    const contacts = list(emergency?.emergency_contacts) as Row[];

    const medicineRows = (active: boolean) =>
      meds.filter((m) => (m.active !== false) === active).map((m) => {
        const when = m.frequency === AS_NEEDED ? "" : list(m.times).map(str).sort().map(formatClock).join(", ");
        const day = m.frequency !== WEEKLY ? "" : m.weekday == null ? " (no day chosen)" : ` on ${WEEKDAYS[Number(m.weekday)]}`;
        return [str(m.name), str(m.dosage), `${str(m.frequency)}${day}${when ? `\n${when}` : ""}`, str(m.notes)];
      });
    const medicineTable = (title: string, active: boolean) =>
      table(title, ["*", "auto", "*", "*"], ["Medicine", "Dose", "When", "Notes"], medicineRows(active), "None entered.");

    return [
      { text: str(c.name), style: "h1", ...(index > 0 && { pageBreak: "before" as const }) },
      { text: `Prepared ${moment(data.exported_at, tz)}. Times are in the ${tz.replaceAll("_", " ")} time zone.`, style: "quiet" },

      ...section("About", [facts([
        ["Name", str(c.recipient_name)],
        ["Age", str(c.recipient_age)],
        ["Health conditions", list(c.conditions).map(str).join(", ")],
      ])], ""),

      ...section("Emergency information", emergency ? [
        facts([
          ["Blood type", str(emergency.blood_type)],
          ["Allergies", list(emergency.allergies).map(str).join(", ")],
          ["Doctor", [str(emergency.doctor_name), str(emergency.doctor_phone)].filter(Boolean).join(", ")],
          ["Insurance", str(emergency.insurance_info)],
          ["Emergency contacts", contacts
            .map((p) => [str(p.name), str(p.relationship), str(p.phone)].filter(Boolean).join(", ")).filter(Boolean).join("\n")],
          ["Notes", str(emergency.additional_notes)],
        ]),
      ] : [], "None entered."),

      ...medicineTable("Current medicines", true),
      ...(meds.some((m) => m.active === false) ? medicineTable("Stopped medicines", false) : []),

      ...table("Check-ins",
        ["auto", "auto", "auto", "auto", "*", "auto"],
        ["Date", "Mood", "Energy", "Pain", "Notes", "By"],
        here(data.check_ins).sort(newestFirst("created_at")).map((ci) => [
          moment(ci.created_at, tz), capitalize(str(ci.mood)), capitalize(str(ci.energy)), capitalize(str(ci.pain)), str(ci.notes), nameOf(ci.created_by),
        ]),
        "None recorded."
      ),

      ...table("Dose history",
        ["auto", "*", "auto", "auto", "auto"],
        ["Day", "Medicine", "Scheduled", "Result", "Recorded by"],
        logs.map((l) => {
          const med = meds.find((m) => m.id === l.medication_id);
          return [
            longDate(str(l.log_date)),
            [med ? str(med.name) : "Removed medicine", str(l.notes)].filter(Boolean).join("\n"),
            l.dose_time ? formatClock(str(l.dose_time)) : "No set time",
            `${capitalize(str(l.status))}${l.undone_at ? `\nUndone by ${nameOf(l.undone_by)}` : ""}`,
            `${nameOf(l.logged_by)}\n${moment(l.logged_at, tz)}`,
          ];
        }),
        "None recorded."
      ),

      ...table("People in this circle", ["*", "*", "auto"], ["Name", "Email", "Role"],
        here(data.circle_members).map((m) => [
          nameOf(m.user_id), str(data.profiles.find((p) => p.id === m.user_id)?.email), capitalize(str(m.role)),
        ]),
        "None."
      ),
    ];
  };

  const agreed = data.consents.filter((c) => c.user_id === userId).sort(newestFirst("agreed_at")).map((c) => {
    const about = data.care_circles.find((x) => x.id === c.circle_id);
    const what = c.kind === "terms" ? "Terms and Privacy Policy" : `Permission to keep ${about ? `${str(about.recipient_name)}'s` : "their"} information`;
    return [what, moment(c.agreed_at, deviceTimeZone)];
  });
  const devices = data.reminder_devices.filter((d) => d.user_id === userId).length;

  const content: Content[] = [
    ...data.care_circles.flatMap(circle),
    {
      unbreakable: true,
      stack: [
        { text: "Your account", style: "h1", ...(data.care_circles.length > 0 && { margin: [0, 28, 0, 4] as [number, number, number, number] }) },
        facts([
          ["Name", str(me?.full_name)],
          ["Email", str(me?.email)],
          ["Joined", me ? moment(me.created_at, deviceTimeZone) : ""],
          ["Dose reminders", devices ? `On for ${devices} ${devices === 1 ? "device" : "devices"}` : "Off"],
        ]),
      ],
    },
    ...table("What you agreed to", ["*", "auto"], ["Agreement", "When"], agreed, "Nothing recorded."),
  ];

  // The full data file still holds these characters, so say where to find them.
  if (!DRAWABLE.test(Object.values(data).flat().map((r) => Object.values(r as Row).flat().map((v) => (typeof v === "object" ? JSON.stringify(v) : str(v))).join(" ")).join(" "))) {
    content.unshift({
      text: "Some characters, such as emoji or some alphabets, can't be shown here and appear as empty boxes. The data file on the same page of MorningHQ has them.",
      style: "notice",
    });
  }

  return {
    info: { title: "MorningHQ care record" },
    pageSize: "LETTER",
    pageMargins: [40, 40, 40, 50],
    content,
    footer: (page, pages) => ({
      margin: [40, 14, 40, 0],
      style: "quiet",
      columns: [
        { text: "Entered by the family in MorningHQ. Private health information.", width: "*" },
        { text: `Page ${page} of ${pages}`, width: "auto" },
      ],
    }),
    defaultStyle: { fontSize: 10.5, lineHeight: 1.15 },
    styles: {
      h1: { fontSize: 20, bold: true, margin: [0, 0, 0, 4] },
      h2: { fontSize: 13, bold: true, color: "#6d28d9", margin: [0, 16, 0, 6] },
      label: { bold: true, color: "#4b5563" },
      quiet: { fontSize: 9.5, color: "#6b7280" },
      notice: { fontSize: 9.5, margin: [0, 0, 0, 12] },
    },
  };
}

export async function careRecordPdf(data: ExportedData, userId: string, deviceTimeZone: string): Promise<Blob> {
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  pdfMake.addVirtualFileSystem(fonts);
  return pdfMake.createPdf(careRecord(data, userId, deviceTimeZone)).getBlob();
}
