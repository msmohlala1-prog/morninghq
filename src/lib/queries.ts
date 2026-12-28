import type { CareCircle, Medication, MedicationLog, CheckIn, EmergencyInfo } from "./types";

function getSupabase() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }
  const { createClient } = require("@/lib/supabase/client");
  return createClient();
}

// Names of removed members are no longer readable, but their entries stay.
const FORMER_MEMBER = "Former member";

export async function getUserCircle(): Promise<CareCircle | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  // Someone in several circles sees the one they joined most recently.
  const { data: membership } = await supabase
    .from("circle_members")
    .select("circle_id")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!membership) return null;

  const { data: circle } = await supabase
    .from("care_circles")
    .select("*")
    .eq("id", membership.circle_id)
    .single();

  if (!circle) return null;

  const { data: members } = await supabase
    .from("circle_members")
    .select(`
      id,
      role,
      joined_at,
      profiles:user_id (id, full_name, email, avatar_color)
    `)
    .eq("circle_id", circle.id);

  return {
    id: circle.id,
    name: circle.name,
    recipientName: circle.recipient_name,
    recipientAge: circle.recipient_age,
    conditions: circle.conditions || [],
    createdAt: circle.created_at,
    createdBy: circle.created_by,
    currentUserId: user.id,
    members: (members || []).map((m: Record<string, unknown>) => {
      const profile = m.profiles as Record<string, unknown>;
      return {
        id: profile.id as string,
        name: profile.full_name as string,
        email: profile.email as string,
        role: m.role as string,
        avatarColor: profile.avatar_color as string,
      };
    }),
  };
}

export async function getMedications(circleId: string): Promise<Medication[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data } = await supabase
    .from("medications")
    .select("*")
    .eq("circle_id", circleId)
    .eq("active", true)
    .order("created_at");

  return (data || []).map((m: Record<string, unknown>) => ({
    id: m.id as string,
    circleId: m.circle_id as string,
    name: m.name as string,
    dosage: m.dosage as string,
    frequency: m.frequency as string,
    times: m.times as string[],
    notes: m.notes as string | undefined,
  }));
}

export async function getMedicationLogs(circleId: string, date?: string): Promise<MedicationLog[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const logDate = date || new Date().toISOString().split("T")[0];

  const { data } = await supabase
    .from("medication_logs")
    .select(`
      *,
      profiles:logged_by (full_name)
    `)
    .eq("circle_id", circleId)
    .eq("log_date", logDate);

  return (data || []).map((l: Record<string, unknown>) => {
    const profile = l.profiles as Record<string, unknown> | null;
    return {
      id: l.id as string,
      medicationId: l.medication_id as string,
      status: l.status as "taken" | "missed" | "skipped",
      loggedBy: (profile?.full_name as string) ?? FORMER_MEMBER,
      loggedAt: l.logged_at as string,
    };
  });
}

export async function logMedication(
  medicationId: string,
  circleId: string,
  status: "taken" | "missed" | "skipped"
) {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("medication_logs")
    .insert({
      medication_id: medicationId,
      circle_id: circleId,
      status,
      logged_by: user.id,
    })
    .select()
    .single();

  return data;
}

export async function getCheckIns(circleId: string): Promise<CheckIn[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data } = await supabase
    .from("check_ins")
    .select(`
      *,
      profiles:created_by (full_name)
    `)
    .eq("circle_id", circleId)
    .order("created_at", { ascending: false })
    .limit(10);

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
  if (!supabase) return null;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: checkIn } = await supabase
    .from("check_ins")
    .insert({
      circle_id: circleId,
      ...data,
      created_by: user.id,
    })
    .select()
    .single();

  return checkIn;
}

export async function getEmergencyInfo(circleId: string): Promise<EmergencyInfo | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data } = await supabase
    .from("emergency_info")
    .select("*")
    .eq("circle_id", circleId)
    .single();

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
): Promise<EmergencyInfo | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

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

  const { data: existing } = await supabase
    .from("emergency_info")
    .select("id")
    .eq("circle_id", circleId)
    .single();

  let data;
  if (existing) {
    const { data: updated } = await supabase
      .from("emergency_info")
      .update(payload)
      .eq("id", existing.id)
      .select()
      .single();
    data = updated;
  } else {
    const { data: inserted } = await supabase
      .from("emergency_info")
      .insert(payload)
      .select()
      .single();
    data = inserted;
  }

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

export async function createInviteLink(circleId: string, userId: string): Promise<string> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Not connected");

  const { data, error } = await supabase
    .from("invites")
    .insert({ circle_id: circleId, invited_by: userId })
    .select("token")
    .single();
  if (error) throw error;

  return `${window.location.origin}/invite/${data.token}`;
}

export async function removeMember(circleId: string, userId: string) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Not connected");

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
  if (!supabase) return;
  await supabase.auth.signOut();
}
