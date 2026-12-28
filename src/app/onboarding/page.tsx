"use client";

import { useState } from "react";
import { Sun, ChevronRight, Plus, X, Heart, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

const COMMON_CONDITIONS = [
  "Type 2 Diabetes", "High Blood Pressure", "Arthritis", "Heart Disease",
  "Dementia", "Alzheimer's", "COPD", "Osteoporosis", "Parkinson's",
  "Kidney Disease", "Cancer", "Depression", "Anxiety", "Stroke Recovery",
];

export default function OnboardingPage() {
  const [step, setStep] = useState(1);
  const [recipientName, setRecipientName] = useState("");
  const [recipientAge, setRecipientAge] = useState("");
  const [conditions, setConditions] = useState<string[]>([]);
  const [customCondition, setCustomCondition] = useState("");
  const [meds, setMeds] = useState([{ name: "", dosage: "", time: "08:00", frequency: "Once daily" }]);
  const [circleId, setCircleId] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const addCondition = (condition: string) => {
    if (!conditions.includes(condition)) {
      setConditions([...conditions, condition]);
    }
  };

  const removeCondition = (condition: string) => {
    setConditions(conditions.filter((c) => c !== condition));
  };

  const addMed = () => {
    setMeds([...meds, { name: "", dosage: "", time: "08:00", frequency: "Once daily" }]);
  };

  const updateMed = (index: number, field: string, value: string) => {
    const updated = [...meds];
    updated[index] = { ...updated[index], [field]: value };
    setMeds(updated);
  };

  const removeMed = (index: number) => {
    if (meds.length > 1) setMeds(meds.filter((_, i) => i !== index));
  };

  const handleStep1Next = async () => {
    setSaving(true);
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: circle, error: circleError } = await supabase
        .from("care_circles")
        .insert({
          name: `${recipientName}'s Care Circle`,
          recipient_name: recipientName,
          recipient_age: recipientAge ? parseInt(recipientAge) : null,
          conditions,
          created_by: user.id,
        })
        .select()
        .single();

      if (circleError) {
        console.error("Circle insert error:", circleError);
        throw circleError;
      }
      if (!circle) throw new Error("Failed to create circle");

      await supabase.from("circle_members").insert({
        circle_id: circle.id,
        user_id: user.id,
        role: "admin",
      });

      setCircleId(circle.id);
      setStep(2);
    } catch (err) {
      console.error("Onboarding error:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleStep2Next = async () => {
    if (!circleId) { setStep(3); return; }
    setSaving(true);
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const validMeds = meds.filter((m) => m.name.trim());
      if (validMeds.length > 0) {
        await supabase.from("medications").insert(
          validMeds.map((m) => ({
            circle_id: circleId,
            name: m.name,
            dosage: m.dosage || "as directed",
            frequency: m.frequency,
            times: [m.time],
            created_by: user.id,
          }))
        );
      }

      const { data: invite } = await supabase
        .from("invites")
        .insert({ circle_id: circleId, invited_by: user.id })
        .select()
        .single();

      if (invite) {
        setInviteLink(`${window.location.origin}/invite/${invite.token}`);
      }
      setStep(3);
    } catch (err) {
      console.error("Medication save error:", err);
      setStep(3);
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = async () => {
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full">
        <div className="flex items-center gap-2 justify-center mb-8">
          <Sun className="w-6 h-6 text-primary" />
          <span className="font-semibold">MorningHQ</span>
        </div>

        {/* Progress */}
        <div className="flex gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`flex-1 h-1.5 rounded-full transition-colors ${
                s <= step ? "bg-primary" : "bg-card-border"
              }`}
            />
          ))}
        </div>

        {/* Step 1: Who are you caring for? */}
        {step === 1 && (
          <div>
            <div className="text-center mb-8">
              <div className="w-14 h-14 bg-primary-light rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Heart className="w-7 h-7 text-primary" />
              </div>
              <h1 className="text-2xl font-bold mb-2">Who are you caring for?</h1>
              <p className="text-muted text-sm">We&apos;ll create a care circle just for them</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Their first name</label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. Margaret"
                  className="w-full px-4 py-3 rounded-xl border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Their age</label>
                <input
                  type="number"
                  value={recipientAge}
                  onChange={(e) => setRecipientAge(e.target.value)}
                  placeholder="e.g. 74"
                  className="w-full px-4 py-3 rounded-xl border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Conditions (select all that apply)</label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {conditions.map((c) => (
                    <button
                      key={c}
                      onClick={() => removeCondition(c)}
                      className="bg-primary-light text-primary-dark px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-1 cursor-pointer"
                    >
                      {c}
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 mb-3">
                  {COMMON_CONDITIONS.filter((c) => !conditions.includes(c)).map((c) => (
                    <button
                      key={c}
                      onClick={() => addCondition(c)}
                      className="border border-card-border px-3 py-1.5 rounded-full text-sm text-muted hover:border-primary hover:text-foreground transition-colors cursor-pointer"
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customCondition}
                    onChange={(e) => setCustomCondition(e.target.value)}
                    placeholder="Add custom condition"
                    className="flex-1 px-3 py-2 rounded-lg border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && customCondition.trim()) {
                        addCondition(customCondition.trim());
                        setCustomCondition("");
                      }
                    }}
                  />
                  <button
                    onClick={() => {
                      if (customCondition.trim()) {
                        addCondition(customCondition.trim());
                        setCustomCondition("");
                      }
                    }}
                    className="px-3 py-2 rounded-lg bg-muted-light text-sm font-medium hover:bg-card-border transition-colors cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            <button
              onClick={handleStep1Next}
              disabled={!recipientName.trim() || saving}
              className="w-full mt-8 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary-dark transition-colors disabled:opacity-30 flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : <>Next: Add Medications <ChevronRight className="w-4 h-4" /></>}
            </button>
          </div>
        )}

        {/* Step 2: Medications */}
        {step === 2 && (
          <div>
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold mb-2">
                What medications does {recipientName} take?
              </h1>
              <p className="text-muted text-sm">You can always add more later</p>
            </div>

            <div className="space-y-4">
              {meds.map((med, i) => (
                <div key={i} className="bg-card rounded-xl border border-card-border p-4 relative">
                  {meds.length > 1 && (
                    <button
                      onClick={() => removeMed(i)}
                      className="absolute top-3 right-3 text-muted hover:text-accent-red cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2 sm:col-span-1">
                      <label className="text-xs text-muted mb-1 block">Medication name</label>
                      <input
                        type="text"
                        value={med.name}
                        onChange={(e) => updateMed(i, "name", e.target.value)}
                        placeholder="e.g. Metformin"
                        className="w-full px-3 py-2.5 rounded-lg border border-card-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="text-xs text-muted mb-1 block">Dosage</label>
                      <input
                        type="text"
                        value={med.dosage}
                        onChange={(e) => updateMed(i, "dosage", e.target.value)}
                        placeholder="e.g. 500mg"
                        className="w-full px-3 py-2.5 rounded-lg border border-card-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted mb-1 block">Time</label>
                      <input
                        type="time"
                        value={med.time}
                        onChange={(e) => updateMed(i, "time", e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg border border-card-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted mb-1 block">Frequency</label>
                      <select
                        value={med.frequency}
                        onChange={(e) => updateMed(i, "frequency", e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg border border-card-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background"
                      >
                        <option>Once daily</option>
                        <option>Twice daily</option>
                        <option>Three times daily</option>
                        <option>As needed</option>
                        <option>Weekly</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}

              <button
                onClick={addMed}
                className="w-full py-3 rounded-xl border border-dashed border-card-border text-sm text-muted font-medium hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add another medication
              </button>
            </div>

            <div className="flex gap-3 mt-8">
              <button
                onClick={() => setStep(1)}
                className="flex-1 py-3 rounded-xl border border-card-border font-medium hover:bg-muted-light transition-colors cursor-pointer"
              >
                Back
              </button>
              <button
                onClick={handleStep2Next}
                disabled={saving}
                className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary-dark transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : <>Next <ChevronRight className="w-4 h-4" /></>}
              </button>
            </div>

            <button
              onClick={handleStep2Next}
              disabled={saving}
              className="w-full text-sm text-muted mt-3 hover:text-foreground transition-colors cursor-pointer"
            >
              Skip for now
            </button>
          </div>
        )}

        {/* Step 3: Invite Family */}
        {step === 3 && (
          <div>
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold mb-2">Invite your family</h1>
              <p className="text-muted text-sm">
                Share a link with siblings, partners, or caregivers
              </p>
            </div>

            <div className="bg-card rounded-xl border border-card-border p-6 text-center mb-6">
              <p className="text-sm text-muted mb-4">
                Share this link to invite someone to {recipientName}&apos;s care circle:
              </p>
              <div className="bg-muted-light rounded-lg px-4 py-3 text-sm font-mono break-all mb-4">
                {inviteLink || "We couldn't create a link. You can make one from the Family tab."}
              </div>
              <button
                onClick={() => {
                  if (inviteLink) navigator.clipboard?.writeText(inviteLink);
                }}
                className="bg-primary text-white px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary-dark transition-colors cursor-pointer"
              >
                Copy Invite Link
              </button>
            </div>

            <p className="text-xs text-muted text-center mb-8">
              This link works for one person and expires after 7 days. You can create more links and remove members from the Family tab.
            </p>

            <button
              onClick={handleFinish}
              className="w-full py-3 rounded-xl bg-foreground text-background font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 cursor-pointer"
            >
              Go to Dashboard
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              onClick={handleFinish}
              className="w-full text-sm text-muted mt-3 hover:text-foreground transition-colors cursor-pointer"
            >
              I&apos;ll invite them later
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
