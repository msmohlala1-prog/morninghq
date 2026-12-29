"use client";

import { useState } from "react";
import { ConditionsPicker } from "../conditions-picker";
import type { CareCircle } from "@/lib/types";

type Details = Pick<CareCircle, "name" | "recipientName" | "recipientAge" | "conditions">;

export function CircleHeader({ circle, onSaved }: { circle: CareCircle; onSaved: (change: Details) => void }) {
  const [editing, setEditing] = useState(false);
  const isAdmin = circle.members.some((m) => m.id === circle.currentUserId && m.role === "admin");

  if (editing) {
    return <EditDetails circle={circle} onCancel={() => setEditing(false)} onSaved={(d) => { onSaved(d); setEditing(false); }} />;
  }

  return (
    <div className="mb-6">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-bold mb-1">{circle.name}</h1>
        {isAdmin && (
          <button onClick={() => setEditing(true)} className="text-sm text-primary font-medium mt-1.5 shrink-0 cursor-pointer">
            Edit details
          </button>
        )}
      </div>
      <p className="text-muted text-sm">
        {circle.recipientName}{circle.recipientAge ? `, age ${circle.recipientAge}` : ""}
      </p>
      {circle.conditions.length > 0 && (
        <div className="mt-3">
          <h2 className="text-xs text-muted mb-1.5">Health conditions</h2>
          <ul className="flex flex-wrap gap-2">
            {circle.conditions.map((c) => (
              <li key={c} className="bg-primary-light text-primary-dark px-3 py-1 rounded-full text-sm font-medium">{c}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function EditDetails({ circle, onCancel, onSaved }: { circle: CareCircle; onCancel: () => void; onSaved: (d: Details) => void }) {
  const [name, setName] = useState(circle.recipientName);
  const [age, setAge] = useState(circle.recipientAge?.toString() ?? "");
  const [conditions, setConditions] = useState(circle.conditions);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    const recipientName = name.trim();
    if (!recipientName) {
      setError("Enter their first name.");
      return;
    }
    const recipientAge = age ? Number(age) : null;
    if (recipientAge !== null && !(Number.isInteger(recipientAge) && recipientAge > 0 && recipientAge < 130)) {
      setError("Check the age.");
      return;
    }
    const details = {
      // The circle is named after them, so keep the two in step.
      name: circle.name === `${circle.recipientName}'s Care Circle` ? `${recipientName}'s Care Circle` : circle.name,
      recipientName,
      recipientAge,
      conditions,
    };
    setSaving(true);
    setError("");
    try {
      const { updateCircleDetails } = await import("@/lib/queries");
      await updateCircleDetails(circle.id, details);
      onSaved(details);
    } catch (err) {
      console.error("Details error:", err);
      setError("Your changes aren't saved yet. Check your connection and try again.");
      setSaving(false);
    }
  };

  const field = "w-full px-3 py-2.5 rounded-lg border border-card-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <section className="bg-card rounded-xl border border-card-border p-4 mb-6 space-y-4">
      <h1 className="font-semibold">Edit details</h1>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">
          First name
          <input value={name} onChange={(e) => setName(e.target.value)} className={`${field} mt-1.5 font-normal`} />
        </label>
        <label className="text-sm font-medium">
          Age
          <input type="number" value={age} onChange={(e) => setAge(e.target.value)} className={`${field} mt-1.5 font-normal`} />
        </label>
      </div>
      <div>
        <h2 className="text-sm font-medium mb-1.5">Health conditions</h2>
        <p className="text-xs text-muted mb-2">Tap one to add or remove it.</p>
        <ConditionsPicker conditions={conditions} onChange={setConditions} />
      </div>
      {error && <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2">{error}</p>}
      <div className="flex gap-2">
        <button onClick={onCancel} disabled={saving} className="px-4 py-2 rounded-lg border border-card-border text-sm font-medium cursor-pointer">Cancel</button>
        <button onClick={handleSave} disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </section>
  );
}
