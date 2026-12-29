export interface CareCircle {
  id: string;
  name: string;
  recipientName: string;
  recipientAge: number | null;
  conditions: string[];
  members: CircleMember[];
  createdBy: string;
  currentUserId: string;
  timeZone: string | null;
  createdAt: string;
}

export interface CircleMember {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member";
  avatarColor: string;
}

export interface Medication {
  id: string;
  circleId: string;
  name: string;
  dosage: string;
  frequency: string;
  times: string[];
  weekday?: number | null;
  notes?: string;
}

export interface MedicationLog {
  id: string;
  medicationId: string;
  status: "taken" | "missed" | "skipped";
  loggedBy: string;
  loggedAt: string;
  logDate: string;
  doseTime: string | null;
  notes?: string;
}

export interface CheckIn {
  id: string;
  circleId: string;
  mood: "good" | "okay" | "low";
  energy: "high" | "medium" | "low";
  pain: "none" | "mild" | "moderate" | "severe";
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface EmergencyInfo {
  id: string;
  circleId: string;
  bloodType: string;
  allergies: string[];
  doctorName: string;
  doctorPhone: string;
  insuranceInfo: string;
  emergencyContacts: EmergencyContact[];
  additionalNotes?: string;
}

export interface EmergencyContact {
  name: string;
  phone: string;
  relationship: string;
}

export interface FeedItem {
  id: string;
  type: "medication" | "checkin" | "member" | "note";
  message: string;
  by: string;
  avatarColor: string;
  timestamp: string;
}
