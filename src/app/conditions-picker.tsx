"use client";

import { useState } from "react";
import { X } from "lucide-react";

const COMMON_CONDITIONS = [
  "Type 2 Diabetes", "High Blood Pressure", "Arthritis", "Heart Disease",
  "Dementia", "Alzheimer's", "COPD", "Osteoporosis", "Parkinson's",
  "Kidney Disease", "Cancer", "Depression", "Anxiety", "Stroke Recovery",
];

export function ConditionsPicker({ conditions, onChange }: { conditions: string[]; onChange: (v: string[]) => void }) {
  const [custom, setCustom] = useState("");

  const add = (condition: string) => {
    if (condition && !conditions.includes(condition)) onChange([...conditions, condition]);
  };
  const addCustom = () => {
    add(custom.trim());
    setCustom("");
  };

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-3">
        {conditions.map((c) => (
          <button
            type="button"
            key={c}
            onClick={() => onChange(conditions.filter((other) => other !== c))}
            aria-label={`Remove ${c}`}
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
            type="button"
            key={c}
            onClick={() => add(c)}
            className="border border-card-border px-3 py-1.5 rounded-full text-sm text-muted hover:border-primary hover:text-foreground transition-colors cursor-pointer"
          >
            {c}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Add custom condition"
          className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-card-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustom();
            }
          }}
        />
        <button
          type="button"
          onClick={addCustom}
          className="px-3 py-2 rounded-lg bg-muted-light text-sm font-medium hover:bg-card-border transition-colors cursor-pointer"
        >
          Add
        </button>
      </div>
    </>
  );
}
