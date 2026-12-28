import { CareCircle, Medication, MedicationLog, CheckIn, EmergencyInfo, FeedItem } from "./types";

export const mockCircle: CareCircle = {
  id: "1",
  name: "Mom's Care Circle",
  recipientName: "Margaret",
  recipientAge: 74,
  conditions: ["Type 2 Diabetes", "High Blood Pressure", "Arthritis"],
  members: [
    { id: "1", name: "Sarah", email: "sarah@email.com", role: "admin", avatarColor: "#7C3AED" },
    { id: "2", name: "James", email: "james@email.com", role: "member", avatarColor: "#3B82F6" },
    { id: "3", name: "Emily", email: "emily@email.com", role: "member", avatarColor: "#EC4899" },
  ],
  createdAt: "2026-12-01",
  createdBy: "1",
  currentUserId: "1",
};

export const mockMedications: Medication[] = [
  {
    id: "1",
    circleId: "1",
    name: "Metformin",
    dosage: "500mg",
    frequency: "Twice daily",
    times: ["08:00", "20:00"],
    notes: "Take with food",
  },
  {
    id: "2",
    circleId: "1",
    name: "Lisinopril",
    dosage: "10mg",
    frequency: "Once daily",
    times: ["08:00"],
    notes: "Morning with water",
  },
  {
    id: "3",
    circleId: "1",
    name: "Ibuprofen",
    dosage: "400mg",
    frequency: "As needed",
    times: ["12:00"],
    notes: "For arthritis pain, max 3x daily",
  },
];

export const mockMedicationLogs: MedicationLog[] = [
  { id: "1", medicationId: "1", status: "taken", loggedBy: "Sarah", loggedAt: "2026-12-28T08:12:00" },
  { id: "2", medicationId: "2", status: "taken", loggedBy: "Sarah", loggedAt: "2026-12-28T08:12:00" },
  { id: "3", medicationId: "3", status: "skipped", loggedBy: "James", loggedAt: "2026-12-28T12:30:00" },
  { id: "4", medicationId: "1", status: "taken", loggedBy: "Emily", loggedAt: "2026-12-27T20:05:00" },
  { id: "5", medicationId: "1", status: "taken", loggedBy: "Sarah", loggedAt: "2026-12-27T08:10:00" },
  { id: "6", medicationId: "2", status: "missed", loggedBy: "James", loggedAt: "2026-12-27T09:00:00" },
];

export const mockCheckIns: CheckIn[] = [
  {
    id: "1",
    circleId: "1",
    mood: "good",
    energy: "medium",
    pain: "mild",
    notes: "She was in good spirits today. Enjoyed her morning tea on the porch.",
    createdBy: "Sarah",
    createdAt: "2026-12-28T18:00:00",
  },
  {
    id: "2",
    circleId: "1",
    mood: "okay",
    energy: "low",
    pain: "moderate",
    notes: "Seemed tired after the doctor visit. Arthritis flaring up.",
    createdBy: "James",
    createdAt: "2026-12-27T19:30:00",
  },
  {
    id: "3",
    circleId: "1",
    mood: "good",
    energy: "high",
    pain: "none",
    notes: "Great day! She walked around the garden and called her friend Helen.",
    createdBy: "Emily",
    createdAt: "2026-12-26T17:45:00",
  },
];

export const mockEmergencyInfo: EmergencyInfo = {
  id: "1",
  circleId: "1",
  bloodType: "O+",
  allergies: ["Penicillin", "Shellfish"],
  doctorName: "Dr. Patricia Williams",
  doctorPhone: "(555) 234-5678",
  insuranceInfo: "Blue Cross Blue Shield - Policy #BCB-449281",
  emergencyContacts: [
    { name: "Sarah Mitchell", phone: "(555) 111-2222", relationship: "Daughter" },
    { name: "James Mitchell", phone: "(555) 333-4444", relationship: "Son" },
    { name: "Helen Porter", phone: "(555) 555-6666", relationship: "Neighbor" },
  ],
  additionalNotes: "Has a pacemaker (installed 2023). Wears hearing aid in left ear. Spare house key is with Helen next door.",
};

export const mockFeed: FeedItem[] = [
  { id: "1", type: "medication", message: "marked Metformin (8:00 AM) as taken", by: "Sarah", avatarColor: "#F59E0B", timestamp: "8:12 AM" },
  { id: "2", type: "medication", message: "marked Lisinopril (8:00 AM) as taken", by: "Sarah", avatarColor: "#F59E0B", timestamp: "8:12 AM" },
  { id: "3", type: "checkin", message: "checked in: Mood good, Energy medium, Pain mild", by: "Sarah", avatarColor: "#F59E0B", timestamp: "6:00 PM yesterday" },
  { id: "4", type: "medication", message: "marked Ibuprofen (12:00 PM) as skipped", by: "James", avatarColor: "#3B82F6", timestamp: "12:30 PM yesterday" },
  { id: "5", type: "medication", message: "⚠️ Lisinopril (8:00 AM) was missed", by: "System", avatarColor: "#EF4444", timestamp: "9:00 AM yesterday" },
  { id: "6", type: "checkin", message: "checked in: Mood okay, Energy low, Pain moderate", by: "James", avatarColor: "#3B82F6", timestamp: "7:30 PM Dec 27" },
  { id: "7", type: "note", message: "Great day! She walked around the garden and called her friend Helen.", by: "Emily", avatarColor: "#EC4899", timestamp: "5:45 PM Dec 26" },
];
