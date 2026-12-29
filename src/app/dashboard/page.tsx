"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Sun, Pill, Heart, Shield, Activity, Plus, X,
  AlertTriangle, Phone, Droplets, Stethoscope,
  MessageCircle, TrendingDown, TrendingUp, Minus, Loader2, LogOut, Settings, Users
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleHeader } from "./circle-header";
import { ConsentGate } from "./consent-gate";
import { FamilyTab } from "./family-tab";
import { MedicationsTab } from "./medications-tab";
import { PlanNotice } from "./plan-notice";
import { ReminderSettings } from "./reminder-settings";
import { dayIn, deviceTimeZone, formatDay, minutesIn } from "@/lib/dates";
import { dosesFor } from "@/lib/doses";
import { openPage } from "@/lib/open-page";
import type { Billing } from "@/lib/plan";
import type { ConsentKind } from "@/lib/queries";
import type { CareCircle, Medication, MedicationLog, CheckIn, EmergencyInfo } from "@/lib/types";

type Tab = "medications" | "checkins" | "emergency" | "feed" | "family";

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<Tab>("medications");
  const [showCheckInForm, setShowCheckInForm] = useState(false);
  const [circle, setCircle] = useState<CareCircle | null>(null);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [medicationLogs, setMedicationLogs] = useState<MedicationLog[]>([]);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [emergencyInfo, setEmergencyInfo] = useState<EmergencyInfo | null>(null);
  const [missingConsents, setMissingConsents] = useState<ConsentKind[]>([]);
  const [billing, setBilling] = useState<Billing | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  // Set each time data loads; nothing that uses it is shown before then.
  const [now, setNow] = useState(new Date(0));
  const router = useRouter();

  const loadData = useCallback(async () => {
    try {
      const { getUserCircle, getMedications, getMedicationLogs, getCheckIns, getEmergencyInfo, getMissingConsents, getBilling } = await import("@/lib/queries");
      const circleData = await getUserCircle();
      if (!circleData) {
        router.push("/onboarding");
        return;
      }

      const missing = await getMissingConsents(circleData);
      setMissingConsents(missing);
      if (missing.length > 0) {
        setCircle(circleData);
        setLoadFailed(false);
        return;
      }

      const today = dayIn(circleData.timeZone ?? deviceTimeZone(), new Date());
      const [meds, logs, cis, emer, plan] = await Promise.all([
        getMedications(circleData.id),
        getMedicationLogs(circleData.id, today),
        getCheckIns(circleData.id),
        getEmergencyInfo(circleData.id),
        // Trouble with billing must never hide care information. The database has the final say on saving.
        getBilling(circleData.id).catch((err) => { console.error("Billing not loaded:", err); return null; }),
      ]);
      setCircle(circleData);
      setMedications(meds);
      setMedicationLogs(logs);
      setCheckIns(cis);
      setEmergencyInfo(emer);
      setBilling(plan);
      setNow(new Date());
      setLoadFailed(false);
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { loadData(); }, [loadData]);

  // Once this session ends, here or in another tab, nothing can be saved, so don't stay.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let left = false;
    import("@/lib/supabase/client").then(({ createClient }) => {
      if (left) return;
      const { data } = createClient().auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !session)) openPage("/login");
      });
      stop = () => data.subscription.unsubscribe();
    });
    return () => {
      left = true;
      stop?.();
    };
  }, []);

  // Keep the day, late doses and relatives' entries current while the page stays open.
  const lastLoad = useRef(0);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastLoad.current < 5_000) return;
      lastLoad.current = Date.now();
      loadData();
    };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [loadData]);

  const handleSignOut = async () => {
    const { signOut } = await import("@/lib/queries");
    await signOut();
    openPage("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-3" />
          <p className="text-muted text-sm">Loading your care circle...</p>
        </div>
      </div>
    );
  }

  if (!circle) {
    if (!loadFailed) return null;
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <h1 className="text-lg font-semibold mb-1">We couldn&apos;t load your care circle</h1>
          <p className="text-muted text-sm mb-4">Your information is safe. Check your connection and try again.</p>
          <button onClick={loadData} className="bg-primary text-white px-5 py-2.5 rounded-full text-sm font-medium cursor-pointer">Try again</button>
        </div>
      </div>
    );
  }

  if (missingConsents.length > 0) {
    return (
      <ConsentGate
        circle={circle}
        missing={missingConsents}
        onAgreed={() => { setLoading(true); loadData(); }}
        onSignOut={handleSignOut}
      />
    );
  }

  const timeZone = circle.timeZone ?? deviceTimeZone();
  const today = dayIn(timeZone, now);
  const minutesNow = minutesIn(timeZone, now);
  const totalMeds = medications.length;
  const doses = medications.flatMap((m) => dosesFor(m, medicationLogs, today, minutesNow).scheduled);
  const takenCount = doses.filter((d) => d.state === "taken").length;
  const lateCount = doses.filter((d) => d.state === "late").length;
  const openCount = doses.filter((d) => !d.log).length;
  const latestCheckIn = checkIns[0];
  const canAdd = billing?.state !== "ended";

  const tabs = [
    { id: "medications" as Tab, label: "Medications", icon: Pill, count: totalMeds || undefined },
    { id: "checkins" as Tab, label: "Check-ins", icon: Heart, count: checkIns.length || undefined },
    { id: "emergency" as Tab, label: "Emergency", icon: Shield },
    { id: "feed" as Tab, label: "Activity", icon: Activity },
    { id: "family" as Tab, label: "Family", icon: Users },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-card-border sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <Sun className="w-6 h-6 text-primary" />
            <span className="font-semibold sr-only min-[360px]:not-sr-only">MorningHQ</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* A large family would push the buttons off a phone screen. The Family tab lists everyone. */}
            <div className="hidden sm:flex -space-x-2">
              {circle.members.map((m) => (
                <div
                  key={m.id}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold border-2 border-card"
                  style={{ backgroundColor: m.avatarColor }}
                  title={m.name}
                >
                  {m.name[0]}
                </div>
              ))}
            </div>
            <Link
              href="/account"
              className="h-8 px-3 rounded-full border border-card-border flex items-center gap-1.5 text-xs font-medium text-muted hover:bg-muted-light transition-colors whitespace-nowrap"
            >
              <Settings className="w-4 h-4" /> Settings
            </Link>
            <button
              onClick={handleSignOut}
              className="h-8 px-3 rounded-full border border-card-border flex items-center gap-1.5 text-xs font-medium text-muted hover:bg-muted-light transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
        {loadFailed && (
          <div role="alert" className="mb-4 bg-accent-red-light text-accent-red rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3">
            <span>We can&apos;t reach MorningHQ, so this may be out of date. Check with your family before giving a dose.</span>
            <button onClick={loadData} className="font-semibold shrink-0 cursor-pointer">Try again</button>
          </div>
        )}

        {billing && <PlanNotice billing={billing} circle={circle} />}

        <CircleHeader circle={circle} onSaved={(change) => setCircle({ ...circle, ...change })} />

        <div className="grid grid-cols-3 gap-3 mb-6">
          <StatusCard
            label="Today's Doses"
            value={doses.length > 0 ? `${takenCount}/${doses.length}` : "None"}
            sub={doses.length === 0 ? "None scheduled" : lateCount > 0 ? `${lateCount} not confirmed` : openCount > 0 ? `${openCount} pending` : "All recorded"}
            color="text-primary"
            bgColor="bg-primary-light"
          />
          <StatusCard
            label="Last Check-in"
            value={latestCheckIn ? capitalize(latestCheckIn.mood) : "None"}
            sub={latestCheckIn ? formatDay(latestCheckIn.createdAt, timeZone, now) : "No check-ins yet"}
            color="text-accent-green"
            bgColor="bg-accent-green-light"
          />
          <StatusCard
            label="Pain Level"
            value={latestCheckIn ? capitalize(latestCheckIn.pain) : "N/A"}
            sub={latestCheckIn ? "" : "Log a check-in"}
            color="text-orange-500"
            bgColor="bg-orange-50"
          />
        </div>

        <div className="flex gap-1 bg-muted-light rounded-xl p-1 mb-6 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span className="sr-only sm:not-sr-only">{tab.label}</span>
              {tab.count && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                  activeTab === tab.id ? "bg-primary-light text-primary-dark" : "bg-card-border"
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {activeTab === "medications" && (
          <p className="text-xs text-muted mb-4">
            MorningHQ is a shared record, not medical advice. Follow the label, and ask a doctor or pharmacist about any dose. Reminders are optional and can fail to arrive, so don&apos;t rely on them.
          </p>
        )}
        {activeTab === "medications" && (
          <MedicationsTab
            circleId={circle.id}
            medications={medications}
            logs={medicationLogs}
            day={today}
            minutesNow={minutesNow}
            timeZone={timeZone}
            canAdd={canAdd}
            onChanged={loadData}
          />
        )}
        {activeTab === "medications" && <ReminderSettings circleId={circle.id} recipientName={circle.recipientName} />}
        {activeTab === "checkins" && (
          <CheckInsTab
            circle={circle}
            timeZone={timeZone}
            checkIns={checkIns}
            canAdd={canAdd}
            showForm={showCheckInForm}
            setShowForm={setShowCheckInForm}
            onNewCheckIn={(ci) => setCheckIns([ci, ...checkIns])}
          />
        )}
        {activeTab === "emergency" && (
          <EmergencyTab info={emergencyInfo} medications={medications} circleId={circle.id} onInfoChange={setEmergencyInfo} />
        )}
        {activeTab === "feed" && (
          <FeedTab checkIns={checkIns} medicationLogs={medicationLogs} medications={medications} circle={circle} timeZone={timeZone} />
        )}
        {activeTab === "family" && (
          <FamilyTab
            circle={circle}
            timeZone={timeZone}
            onTimeZone={(tz) => { setCircle({ ...circle, timeZone: tz }); loadData(); }}
            onRemoved={(id) => setCircle({ ...circle, members: circle.members.filter((m) => m.id !== id) })}
          />
        )}
      </main>
    </div>
  );
}

function StatusCard({ label, value, sub, color, bgColor }: {
  label: string; value: string; sub: string; color: string; bgColor: string;
}) {
  return (
    <div className={`${bgColor} rounded-xl p-4`}>
      <p className="text-xs text-muted mb-1">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
      <p className="text-xs text-muted mt-1">{sub}</p>
    </div>
  );
}

function CheckInsTab({ circle, timeZone, checkIns, canAdd, showForm, setShowForm, onNewCheckIn }: {
  circle: CareCircle; timeZone: string; checkIns: CheckIn[]; canAdd: boolean; showForm: boolean;
  setShowForm: (v: boolean) => void; onNewCheckIn: (ci: CheckIn) => void;
}) {
  const [mood, setMood] = useState<string>("");
  const [energy, setEnergy] = useState<string>("");
  const [pain, setPain] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const moodOptions = [
    { value: "good", label: "Good", emoji: "\u{1F60A}" },
    { value: "okay", label: "Okay", emoji: "\u{1F610}" },
    { value: "low", label: "Low", emoji: "\u{1F614}" },
  ];

  const energyOptions = [
    { value: "high", label: "High", icon: TrendingUp },
    { value: "medium", label: "Medium", icon: Minus },
    { value: "low", label: "Low", icon: TrendingDown },
  ];

  const painOptions = [
    { value: "none", label: "None" },
    { value: "mild", label: "Mild" },
    { value: "moderate", label: "Moderate" },
    { value: "severe", label: "Severe" },
  ];

  const handleSave = async () => {
    if (!mood || !energy || !pain) return;
    setSaving(true);
    setError("");
    try {
      const { createCheckIn } = await import("@/lib/queries");
      const result = await createCheckIn(circle.id, { mood, energy, pain, notes: notes || undefined });
      onNewCheckIn({
        id: result.id,
        circleId: circle.id,
        mood: mood as CheckIn["mood"],
        energy: energy as CheckIn["energy"],
        pain: pain as CheckIn["pain"],
        notes: notes || undefined,
        createdBy: "You",
        createdAt: result.created_at,
      });
      setShowForm(false);
      setMood(""); setEnergy(""); setPain(""); setNotes("");
    } catch (err) {
      console.error("Check-in error:", err);
      setError("Your check-in isn't saved yet. Everything you entered is still here, so check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {!showForm ? (
        <>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recent Check-ins</h2>
            {canAdd && (
              <button
                onClick={() => setShowForm(true)}
                className="bg-primary text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-primary-dark transition-colors cursor-pointer"
              >
                + New Check-in
              </button>
            )}
          </div>

          {checkIns.length === 0 ? (
            <div className="text-center py-12">
              <Heart className="w-12 h-12 text-muted mx-auto mb-3 opacity-30" />
              <h3 className="font-semibold mb-1">No check-ins yet</h3>
              {canAdd && <p className="text-sm text-muted">Tap &quot;+ New Check-in&quot; to log how {circle.recipientName} is doing today.</p>}
            </div>
          ) : (
            <div className="space-y-3">
              {checkIns.map((ci) => (
                <div key={ci.id} className="bg-card rounded-xl border border-card-border p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
                        style={{ backgroundColor: circle.members.find((m) => m.name === ci.createdBy)?.avatarColor || "#7C3AED" }}
                      >
                        {ci.createdBy[0]}
                      </div>
                      <span className="text-sm font-medium">{ci.createdBy}</span>
                    </div>
                    <span className="text-xs text-muted">{formatDay(ci.createdAt, timeZone)}</span>
                  </div>
                  <div className="flex gap-3 mb-2">
                    <Tag label={`Mood: ${ci.mood}`} variant={ci.mood === "good" ? "green" : ci.mood === "okay" ? "amber" : "red"} />
                    <Tag label={`Energy: ${ci.energy}`} variant={ci.energy === "high" ? "green" : ci.energy === "medium" ? "amber" : "red"} />
                    <Tag label={`Pain: ${ci.pain}`} variant={ci.pain === "none" ? "green" : ci.pain === "mild" ? "amber" : "red"} />
                  </div>
                  {ci.notes && <p className="text-sm text-muted mt-2">{ci.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="bg-card rounded-xl border border-card-border p-6">
          <h2 className="text-lg font-semibold mb-1">
            How is {circle.recipientName} today?
          </h2>
          <p className="text-sm text-muted mb-6">Quick daily update for the family</p>

          <div className="space-y-6">
            <div>
              <label className="text-sm font-medium mb-3 block">Mood</label>
              <div className="flex gap-2">
                {moodOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setMood(opt.value)}
                    className={`flex-1 py-3 rounded-xl border text-center transition-all cursor-pointer ${
                      mood === opt.value ? "border-primary bg-primary-light" : "border-card-border hover:border-primary/30"
                    }`}
                  >
                    <span className="text-2xl block mb-1">{opt.emoji}</span>
                    <span className="text-xs font-medium">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-3 block">Energy Level</label>
              <div className="flex gap-2">
                {energyOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setEnergy(opt.value)}
                    className={`flex-1 py-3 rounded-xl border text-center transition-all cursor-pointer ${
                      energy === opt.value ? "border-primary bg-primary-light" : "border-card-border hover:border-primary/30"
                    }`}
                  >
                    <opt.icon className="w-5 h-5 mx-auto mb-1" />
                    <span className="text-xs font-medium">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-3 block">Pain Level</label>
              <div className="flex gap-2">
                {painOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setPain(opt.value)}
                    className={`flex-1 py-2.5 rounded-xl border text-center text-sm transition-all cursor-pointer ${
                      pain === opt.value
                        ? opt.value === "none" ? "border-accent-green bg-accent-green-light"
                        : opt.value === "mild" ? "border-orange-400 bg-orange-50"
                        : opt.value === "moderate" ? "border-orange-400 bg-orange-50"
                        : "border-accent-red bg-accent-red-light"
                        : "border-card-border hover:border-primary/30"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Notes (optional)</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="How was their day? Anything the family should know?"
                className="w-full border border-card-border rounded-xl p-3 text-sm resize-none h-24 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary bg-background"
              />
            </div>

            {error && <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2">{error}</p>}

            <div className="flex gap-3">
              <button
                onClick={() => setShowForm(false)}
                className="flex-1 py-3 rounded-xl border border-card-border font-medium text-sm hover:bg-muted-light transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!mood || !energy || !pain || saving}
                className="flex-1 py-3 rounded-xl bg-primary text-white font-medium text-sm hover:bg-primary-dark transition-colors disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Saving..." : "Save Check-in"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmergencyTab({ info, medications, circleId, onInfoChange }: {
  info: EmergencyInfo | null; medications: Medication[]; circleId: string;
  onInfoChange: (info: EmergencyInfo) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (editing || !info) {
    return (
      <EmergencyForm
        circleId={circleId}
        existing={info}
        onSave={(saved) => { onInfoChange(saved); setEditing(false); }}
        onCancel={info ? () => setEditing(false) : undefined}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-accent-red-light/50 border border-accent-red/20 rounded-xl p-4 flex items-start gap-3">
        <Shield className="w-5 h-5 text-accent-red mt-0.5" />
        <div className="flex-1">
          <p className="text-sm font-medium text-accent-red">Emergency Info Card</p>
          <p className="text-xs text-accent-red/70 mt-0.5">
            In an emergency, call 911 first. Then show this to paramedics or ER staff. Your family entered it, so keep it up to date.
          </p>
        </div>
        <button
          onClick={() => setEditing(true)}
          className="text-xs text-primary font-medium hover:text-primary-dark cursor-pointer"
        >
          Edit
        </button>
      </div>

      <div className="bg-card rounded-xl border border-card-border divide-y divide-card-border">
        {info.bloodType && <InfoRow icon={<Droplets className="w-4 h-4" />} label="Blood Type" value={info.bloodType} />}
        {info.allergies.length > 0 && <InfoRow icon={<AlertTriangle className="w-4 h-4" />} label="Allergies" value={info.allergies.join(", ")} highlight />}
        {info.doctorName && <InfoRow icon={<Stethoscope className="w-4 h-4" />} label="Doctor" value={`${info.doctorName}${info.doctorPhone ? ` \u2014 ${info.doctorPhone}` : ""}`} />}
        {info.insuranceInfo && <InfoRow icon={<Shield className="w-4 h-4" />} label="Insurance" value={info.insuranceInfo} />}
      </div>

      {medications.length > 0 && (
        <div className="bg-card rounded-xl border border-card-border p-4">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
            <Pill className="w-4 h-4 text-primary" />
            Current Medications
          </h3>
          <div className="space-y-2">
            {medications.map((med) => (
              <div key={med.id} className="flex items-center justify-between py-1.5">
                <span className="text-sm font-medium">{med.name}</span>
                <span className="text-sm text-muted">{med.dosage} &middot; {med.frequency}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {info.emergencyContacts.length > 0 && (
        <div className="bg-card rounded-xl border border-card-border p-4">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
            <Phone className="w-4 h-4 text-accent-blue" />
            Emergency Contacts
          </h3>
          <div className="space-y-3">
            {info.emergencyContacts.map((contact, i) => (
              <div key={i} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{contact.name}</p>
                  <p className="text-xs text-muted">{contact.relationship}</p>
                </div>
                <a href={`tel:${contact.phone}`} className="text-sm text-accent-blue font-medium">
                  {contact.phone}
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {info.additionalNotes && (
        <div className="bg-card rounded-xl border border-card-border p-4">
          <h3 className="font-semibold text-sm mb-2 flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-muted" />
            Important Notes
          </h3>
          <p className="text-sm text-muted">{info.additionalNotes}</p>
        </div>
      )}
    </div>
  );
}

function EmergencyForm({ circleId, existing, onSave, onCancel }: {
  circleId: string;
  existing: EmergencyInfo | null;
  onSave: (info: EmergencyInfo) => void;
  onCancel?: () => void;
}) {
  const [bloodType, setBloodType] = useState(existing?.bloodType || "");
  const [allergies, setAllergies] = useState(existing?.allergies.join(", ") || "");
  const [doctorName, setDoctorName] = useState(existing?.doctorName || "");
  const [doctorPhone, setDoctorPhone] = useState(existing?.doctorPhone || "");
  const [insuranceInfo, setInsuranceInfo] = useState(existing?.insuranceInfo || "");
  const [additionalNotes, setAdditionalNotes] = useState(existing?.additionalNotes || "");
  const [contacts, setContacts] = useState<{ name: string; phone: string; relationship: string }[]>(
    existing?.emergencyContacts.length ? existing.emergencyContacts : [{ name: "", phone: "", relationship: "" }]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const bloodTypes = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

  const updateContact = (i: number, field: string, value: string) => {
    const updated = [...contacts];
    updated[i] = { ...updated[i], [field]: value };
    setContacts(updated);
  };

  const addContact = () => setContacts([...contacts, { name: "", phone: "", relationship: "" }]);

  const removeContact = (i: number) => {
    if (contacts.length <= 1) return;
    setContacts(contacts.filter((_, idx) => idx !== i));
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const { saveEmergencyInfo } = await import("@/lib/queries");
      const result = await saveEmergencyInfo(circleId, {
        bloodType,
        allergies: allergies.split(",").map((a) => a.trim()).filter(Boolean),
        doctorName,
        doctorPhone,
        insuranceInfo,
        emergencyContacts: contacts.filter((c) => c.name && c.phone),
        additionalNotes: additionalNotes || undefined,
      });
      onSave(result);
    } catch (err) {
      console.error("Failed to save emergency info:", err);
      setError("The emergency card isn't saved yet. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-card rounded-xl border border-card-border p-6">
      <h2 className="text-lg font-semibold mb-1">
        {existing ? "Edit Emergency Info" : "Set Up Emergency Info"}
      </h2>
      <p className="text-sm text-muted mb-6">
        You can show this card to paramedics or ER staff. In an emergency, call 911 first.
      </p>

      <div className="space-y-5">
        <div>
          <label className="text-sm font-medium mb-2 block">Blood Type</label>
          <div className="flex flex-wrap gap-2">
            {bloodTypes.map((bt) => (
              <button
                key={bt}
                onClick={() => setBloodType(bloodType === bt ? "" : bt)}
                className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all cursor-pointer ${
                  bloodType === bt
                    ? "border-primary bg-primary-light text-primary-dark"
                    : "border-card-border hover:border-primary/30"
                }`}
              >
                {bt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-sm font-medium mb-1.5 block">Allergies</label>
          <input
            type="text"
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
            placeholder="e.g. Penicillin, Peanuts, Latex (comma-separated)"
            className="w-full px-4 py-3 rounded-xl border border-card-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium mb-1.5 block">Doctor Name</label>
            <input
              type="text"
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
              placeholder="Dr. Smith"
              className="w-full px-4 py-3 rounded-xl border border-card-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">Doctor Phone</label>
            <input
              type="tel"
              value={doctorPhone}
              onChange={(e) => setDoctorPhone(e.target.value)}
              placeholder="(555) 123-4567"
              className="w-full px-4 py-3 rounded-xl border border-card-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium mb-1.5 block">Insurance Info</label>
          <input
            type="text"
            value={insuranceInfo}
            onChange={(e) => setInsuranceInfo(e.target.value)}
            placeholder="e.g. Blue Cross Blue Shield, Policy #12345"
            className="w-full px-4 py-3 rounded-xl border border-card-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="text-sm font-medium">Emergency Contacts</label>
            <button
              onClick={addContact}
              className="text-xs text-primary font-medium hover:text-primary-dark cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Add Contact
            </button>
          </div>
          <div className="space-y-3">
            {contacts.map((contact, i) => (
              <div key={i} className="bg-background rounded-xl border border-card-border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted font-medium">Contact {i + 1}</span>
                  {contacts.length > 1 && (
                    <button onClick={() => removeContact(i)} className="text-muted hover:text-accent-red cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={contact.name}
                    onChange={(e) => updateContact(i, "name", e.target.value)}
                    placeholder="Name"
                    className="px-3 py-2 rounded-lg border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                  <input
                    type="tel"
                    value={contact.phone}
                    onChange={(e) => updateContact(i, "phone", e.target.value)}
                    placeholder="Phone"
                    className="px-3 py-2 rounded-lg border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                  <input
                    type="text"
                    value={contact.relationship}
                    onChange={(e) => updateContact(i, "relationship", e.target.value)}
                    placeholder="Relationship"
                    className="px-3 py-2 rounded-lg border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="text-sm font-medium mb-1.5 block">Additional Notes</label>
          <textarea
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
            placeholder="e.g. Has a pacemaker, DNR on file, wheelchair user"
            className="w-full border border-card-border rounded-xl p-3 text-sm resize-none h-20 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary bg-background"
          />
        </div>

        {error && <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2">{error}</p>}

        <div className="flex gap-3">
          {onCancel && (
            <button
              onClick={onCancel}
              className="flex-1 py-3 rounded-xl border border-card-border font-medium text-sm hover:bg-muted-light transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-3 rounded-xl bg-primary text-white font-medium text-sm hover:bg-primary-dark transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving..." : existing ? "Update Info" : "Save Emergency Info"}
          </button>
        </div>
      </div>
    </div>
  );
}

function FeedTab({ checkIns, medicationLogs, medications, circle, timeZone }: {
  checkIns: CheckIn[]; medicationLogs: MedicationLog[]; medications: Medication[]; circle: CareCircle; timeZone: string;
}) {
  const feedItems = [
    ...checkIns.map((ci) => ({
      id: `ci-${ci.id}`,
      by: ci.createdBy,
      message: `logged a check-in: mood ${ci.mood}, energy ${ci.energy}, pain ${ci.pain}`,
      timestamp: ci.createdAt,
      avatarColor: circle.members.find((m) => m.name === ci.createdBy)?.avatarColor || "#7C3AED",
    })),
    ...medicationLogs.map((ml) => ({
      id: `ml-${ml.id}`,
      by: ml.loggedBy,
      message: `marked ${medications.find((m) => m.id === ml.medicationId)?.name ?? "a stopped medicine"} as ${ml.status}`,
      timestamp: ml.loggedAt,
      avatarColor: circle.members.find((m) => m.name === ml.loggedBy)?.avatarColor || "#7C3AED",
    })),
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  if (feedItems.length === 0) {
    return (
      <div className="text-center py-12">
        <Activity className="w-12 h-12 text-muted mx-auto mb-3 opacity-30" />
        <h3 className="font-semibold mb-1">No activity yet</h3>
        <p className="text-sm text-muted">Actions like logging medications and check-ins will appear here.</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">Family Activity</h2>
      <div className="space-y-1">
        {feedItems.map((item) => (
          <div key={item.id} className="flex items-start gap-3 py-3 border-b border-card-border last:border-0">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5"
              style={{ backgroundColor: item.avatarColor }}
            >
              {item.by[0]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm">
                <span className="font-medium">{item.by}</span>{" "}
                <span className="text-muted">{item.message}</span>
              </p>
              <p className="text-xs text-muted mt-0.5">{formatDay(item.timestamp, timeZone)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function InfoRow({ icon, label, value, highlight }: {
  icon: React.ReactNode; label: string; value: string; highlight?: boolean;
}) {
  return (
    <div className="flex items-start gap-3 p-4">
      <div className="text-muted mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-muted mb-0.5">{label}</p>
        <p className={`text-sm font-medium ${highlight ? "text-accent-red" : ""}`}>{value}</p>
      </div>
    </div>
  );
}

function Tag({ label, variant }: { label: string; variant: "green" | "amber" | "red" }) {
  const colors = {
    green: "bg-accent-green-light text-accent-green",
    amber: "bg-orange-50 text-orange-500",
    red: "bg-accent-red-light text-accent-red",
  };
  return (
    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${colors[variant]}`}>
      {label}
    </span>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
