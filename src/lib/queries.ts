import { createClient } from "@/lib/supabase/client";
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

export async function signOut() {
  const supabase = getSupabase();
  await supabase.auth.signOut();
}
