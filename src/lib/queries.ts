import { createClient } from "@/lib/supabase/client";
import type { ExportedData } from "./care-record";
import type { Billing } from "./plan";
import type { CareCircle, Medication, MedicationLog, CheckIn, EmergencyInfo } from "./types";

// Every function here throws when a read or save fails, so that screens can say so
// instead of showing something that was never stored.
function getSupabase() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    throw new Error("Supabase is not configured");
  }
  return createClient();
}

async function requireUser(supabase: ReturnType<typeof createClient>) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error("Not signed in");
  return user;
}

// Names of removed members are no longer readable, but their entries stay.
const FORMER_MEMBER = "Former member";

export async function getUserCircle(): Promise<CareCircle | null> {
  const supabase = getSupabase();

  const user = await requireUser(supabase);

  // Someone in several circles sees the one they joined most recently.
  const { data: membership, error: membershipError } = await supabase
    .from("circle_members")
    .select("circle_id")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (membershipError) throw membershipError;
  if (!membership) return null;

  const { data: circle, error: circleError } = await supabase
    .from("care_circles")
    .select("*")
    .eq("id", membership.circle_id)
    .single();

  if (circleError) throw circleError;

  const { data: members, error: membersError } = await supabase
    .from("circle_members")
    .select(`
      id,
      role,
      joined_at,
      profiles:user_id (id, full_name, email, avatar_color)
    `)
    .eq("circle_id", circle.id);
  if (membersError) throw membersError;

  return {
    id: circle.id,
    name: circle.name,
    recipientName: circle.recipient_name,
    recipientAge: circle.recipient_age,
    conditions: circle.conditions || [],
    createdAt: circle.created_at,
    createdBy: circle.created_by,
    currentUserId: user.id,
    timeZone: circle.time_zone,
    members: (members || []).map((m) => {
      const profile = m.profiles as unknown as Record<string, unknown>;
      return {
        id: profile.id as string,
        name: profile.full_name as string,
        email: profile.email as string,
        role: m.role as "admin" | "member",
        avatarColor: profile.avatar_color as string,
      };
    }),
  };
}

export async function getBilling(circleId: string): Promise<Billing> {
  const { data, error } = await getSupabase().rpc("get_billing", { circle: circleId });
  if (error) throw error;
  return {
    state: data.state,
    isPayer: data.is_payer,
    trialEndsAt: data.trial_ends_at,
    remind: data.remind,
    paidUntil: data.paid_until,
    cancelsAt: data.cancels_at,
    portalUrl: data.portal_url,
    checkout: data.checkout,
  };
}

export async function getMedications(circleId: string): Promise<Medication[]> {
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("medications")
    .select("*")
    .eq("circle_id", circleId)
    .eq("active", true)
    .order("created_at");
  if (error) throw error;

  return (data || []).map(toMedication);
}

function toMedication(m: Record<string, unknown>): Medication {
  return {
    id: m.id as string,
    circleId: m.circle_id as string,
    name: m.name as string,
    dosage: m.dosage as string,
    frequency: m.frequency as string,
    times: m.times as string[],
    weekday: m.weekday as number | null,
    notes: (m.notes as string | null) ?? undefined,
  };
}

export type MedicationInput = Pick<Medication, "name" | "dosage" | "frequency" | "times" | "weekday" | "notes">;

function toRow(m: MedicationInput) {
  return {
    name: m.name.trim(),
    dosage: m.dosage.trim() || "as directed",
    frequency: m.frequency,
    times: [...m.times].sort(),
    weekday: m.weekday ?? null,
    notes: m.notes?.trim() || null,
  };
}

export async function addMedications(circleId: string, meds: MedicationInput[]): Promise<Medication[]> {
  const supabase = getSupabase();
  const user = await requireUser(supabase);

  const { data, error } = await supabase
    .from("medications")
    .insert(meds.map((m) => ({ ...toRow(m), circle_id: circleId, created_by: user.id })))
    .select();
  if (error) throw error;
  return data.map(toMedication);
}

export async function updateMedication(id: string, med: MedicationInput): Promise<Medication> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("medications").update(toRow(med)).eq("id", id).select().single();
  if (error) throw error;
  return toMedication(data);
}

/** Stops a medicine but keeps its history. */
export async function stopMedication(id: string) {
  const supabase = getSupabase();
  const { error } = await supabase.from("medications").update({ active: false }).eq("id", id).select("id").single();
  if (error) throw error;
}

/** `day` is the date in the circle's time zone. */
export async function getMedicationLogs(circleId: string, day: string): Promise<MedicationLog[]> {
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("medication_logs")
    .select(`
      *,
      profiles:logged_by (full_name)
    `)
    .eq("circle_id", circleId)
    .eq("log_date", day)
    .is("undone_at", null)
    .order("logged_at");
  if (error) throw error;

  return (data || []).map((l: Record<string, unknown>) => {
    const profile = l.profiles as Record<string, unknown> | null;
    return {
      id: l.id as string,
      medicationId: l.medication_id as string,
      status: l.status as "taken" | "missed" | "skipped",
      loggedBy: (profile?.full_name as string) ?? FORMER_MEMBER,
      loggedAt: l.logged_at as string,
      logDate: l.log_date as string,
      doseTime: l.dose_time as string | null,
    };
  });
}

/** Returns "already_logged" if someone else recorded this scheduled dose first. */
export async function logDose(
  medication: Medication,
  day: string,
  doseTime: string | null
): Promise<"saved" | "already_logged"> {
  const supabase = getSupabase();
  const user = await requireUser(supabase);

  const { error } = await supabase.from("medication_logs").insert({
    medication_id: medication.id,
    circle_id: medication.circleId,
    status: "taken",
    logged_by: user.id,
    log_date: day,
    dose_time: doseTime,
  });
  if (error?.code === "23505") return "already_logged";
  if (error) throw error;
  return "saved";
}

export async function undoDose(logId: string) {
  const supabase = getSupabase();
  const { error } = await supabase.rpc("undo_medication_log", { log_id: logId });
  if (error) throw error;
}

export async function updateCircleDetails(
  circleId: string,
  details: { name: string; recipientName: string; recipientAge: number | null; conditions: string[] }
) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("care_circles")
    .update({
      name: details.name,
      recipient_name: details.recipientName,
      recipient_age: details.recipientAge,
      conditions: details.conditions,
    })
    .eq("id", circleId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function setTimeZone(circleId: string, timeZone: string) {
  const supabase = getSupabase();
  const { error } = await supabase.from("care_circles").update({ time_zone: timeZone }).eq("id", circleId).select("id").single();
  if (error) throw error;
}

export async function getCheckIns(circleId: string): Promise<CheckIn[]> {
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("check_ins")
    .select(`
      *,
      profiles:created_by (full_name)
    `)
    .eq("circle_id", circleId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw error;

  return (data || []).map((c: Record<string, unknown>) => {
    const profile = c.profiles as Record<string, unknown> | null;
    return {
      id: c.id as string,
      circleId: c.circle_id as string,
      mood: c.mood as "good" | "okay" | "low",
      energy: c.energy as "high" | "medium" | "low",
      pain: c.pain as "none" | "mild" | "moderate" | "severe",
      notes: c.notes as string | undefined,
      createdBy: (profile?.full_name as string) ?? FORMER_MEMBER,
      createdAt: c.created_at as string,
    };
  });
}

export async function createCheckIn(
  circleId: string,
  data: { mood: string; energy: string; pain: string; notes?: string }
) {
  const supabase = getSupabase();

  const user = await requireUser(supabase);

  const { data: checkIn, error } = await supabase
    .from("check_ins")
    .insert({
      circle_id: circleId,
      ...data,
      created_by: user.id,
    })
    .select()
    .single();
  if (error) throw error;

  return checkIn;
}

export async function getEmergencyInfo(circleId: string): Promise<EmergencyInfo | null> {
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("emergency_info")
    .select("*")
    .eq("circle_id", circleId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    circleId: data.circle_id,
    bloodType: data.blood_type,
    allergies: data.allergies || [],
    doctorName: data.doctor_name,
    doctorPhone: data.doctor_phone,
    insuranceInfo: data.insurance_info,
    emergencyContacts: data.emergency_contacts || [],
    additionalNotes: data.additional_notes,
  };
}

export async function saveEmergencyInfo(
  circleId: string,
  info: {
    bloodType: string;
    allergies: string[];
    doctorName: string;
    doctorPhone: string;
    insuranceInfo: string;
    emergencyContacts: { name: string; phone: string; relationship: string }[];
    additionalNotes?: string;
  }
): Promise<EmergencyInfo> {
  const supabase = getSupabase();

  const payload = {
    circle_id: circleId,
    blood_type: info.bloodType || null,
    allergies: info.allergies.filter(Boolean),
    doctor_name: info.doctorName || null,
    doctor_phone: info.doctorPhone || null,
    insurance_info: info.insuranceInfo || null,
    emergency_contacts: info.emergencyContacts.filter((c) => c.name && c.phone),
    additional_notes: info.additionalNotes || null,
  };

  const { data, error } = await supabase
    .from("emergency_info")
    .upsert({ ...payload, updated_at: new Date().toISOString() }, { onConflict: "circle_id" })
    .select()
    .single();
  if (error) throw error;

  return {
    id: data.id,
    circleId: data.circle_id,
    bloodType: data.blood_type,
    allergies: data.allergies || [],
    doctorName: data.doctor_name,
    doctorPhone: data.doctor_phone,
    insuranceInfo: data.insurance_info,
    emergencyContacts: data.emergency_contacts || [],
    additionalNotes: data.additional_notes,
  };
}

export async function createInviteLink(circleId: string): Promise<string> {
  const supabase = getSupabase();
  const user = await requireUser(supabase);

  const { data, error } = await supabase
    .from("invites")
    .insert({ circle_id: circleId, invited_by: user.id })
    .select("token")
    .single();
  if (error) throw error;

  return `${window.location.origin}/invite/${data.token}`;
}

export async function removeMember(circleId: string, userId: string) {
  const supabase = getSupabase();

  // Ask for the removed row back: a refused delete is not an error, just empty.
  const { data, error } = await supabase
    .from("circle_members")
    .delete()
    .eq("circle_id", circleId)
    .eq("user_id", userId)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("Member was not removed");
}

// Change this whenever the terms, privacy policy or permission wording changes in a
// way people should agree to again.
export const CONSENT_VERSION = "2026-12-29-paid-plan";

export type ConsentKind = "terms" | "recipient_permission";

/** What this person still has to agree to before opening the circle. */
export async function getMissingConsents(circle: CareCircle): Promise<ConsentKind[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("consents").select("kind, circle_id").eq("version", CONSENT_VERSION);
  if (error) throw error;

  const missing: ConsentKind[] = [];
  if (!data.some((c) => c.kind === "terms")) missing.push("terms");
  if (circle.createdBy === circle.currentUserId && !data.some((c) => c.kind === "recipient_permission" && c.circle_id === circle.id)) {
    missing.push("recipient_permission");
  }
  return missing;
}

export async function recordConsents(circleId: string, kinds: ConsentKind[]) {
  const supabase = getSupabase();
  for (const kind of kinds) {
    const { error } = await supabase
      .from("consents")
      .insert({ kind, version: CONSENT_VERSION, circle_id: kind === "recipient_permission" ? circleId : null });
    // Already recorded, for example in another tab.
    if (error && error.code !== "23505") throw error;
  }
}

/** Call only once the person has agreed to the terms and confirmed permission. */
export async function createCircle(details: {
  name: string; recipientName: string; recipientAge: number | null; conditions: string[]; timeZone: string;
}): Promise<string> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("create_care_circle", {
    circle_name: details.name,
    recipient_name: details.recipientName,
    recipient_age: details.recipientAge,
    conditions: details.conditions,
    time_zone: details.timeZone,
    consent_version: CONSENT_VERSION,
  });
  if (error) throw error;
  return data as string;
}

export interface AccountSummary {
  email: string;
  ownCircles: { id: string; name: string; recipientName: string }[];
}

export async function getAccount(): Promise<AccountSummary> {
  const supabase = getSupabase();
  const user = await requireUser(supabase);
  const { data, error } = await supabase
    .from("care_circles")
    .select("id, name, recipient_name")
    .eq("created_by", user.id)
    .order("created_at");
  if (error) throw error;
  return {
    email: user.email ?? "",
    ownCircles: data.map((c) => ({ id: c.id, name: c.name, recipientName: c.recipient_name })),
  };
}

/** Everything the signed-in person can see, as stored. */
export async function exportMyData(): Promise<{ userId: string; data: ExportedData }> {
  const supabase = getSupabase();
  const user = await requireUser(supabase);

  // The database returns at most 1,000 rows at a time.
  const all = async (table: string) => {
    const rows: Record<string, unknown>[] = [];
    for (;;) {
      const { data, error } = await supabase.from(table).select("*").order("id").range(rows.length, rows.length + 999);
      if (error) throw error;
      if (!data.length) return rows;
      rows.push(...data);
    }
  };

  const tables = ["profiles", "care_circles", "circle_members", "medications", "medication_logs", "check_ins", "emergency_info", "consents", "reminder_devices"] as const;
  const contents = await Promise.all(tables.map(all));
  const data = { exported_at: new Date().toISOString(), ...Object.fromEntries(tables.map((t, i) => [t, contents[i]])) };
  return { userId: user.id, data: data as ExportedData };
}

/** The database refuses to delete a circle that Paddle is still charging for. */
export const isStillPaying = (err: unknown) => (err as { code?: string } | null)?.code === "MH001";

export async function deleteCircle(circleId: string) {
  const supabase = getSupabase();
  // Ask for the deleted row back: a refused delete is not an error, just empty.
  const { data, error } = await supabase.from("care_circles").delete().eq("id", circleId).select("id");
  if (error) throw error;
  if (!data.length) throw new Error("Circle was not deleted");
}

export async function deleteMyAccount() {
  const supabase = getSupabase();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw error;
  // The account no longer exists, so only this browser's session is left to clear.
  await supabase.auth.signOut({ scope: "local" });
}

export async function signOut() {
  const supabase = getSupabase();
  // Someone else may use this device next. If this fails, still sign out.
  await import("./push").then((p) => p.turnOffReminders()).catch((err) => console.error("Reminders not turned off:", err));
  // Only this device: signing out on a phone shouldn't end the session on a computer.
  await supabase.auth.signOut({ scope: "local" });
}
