"use client";

import { useState } from "react";
import { TimeZoneSelect } from "../time-zone-select";
import type { CareCircle, CircleMember } from "@/lib/types";

export function FamilyTab({ circle, timeZone, onTimeZone, onRemoved }: {
  circle: CareCircle;
  timeZone: string;
  onTimeZone: (timeZone: string) => void;
  onRemoved: (memberId: string) => void;
}) {
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isAdmin = circle.members.some((m) => m.id === circle.currentUserId && m.role === "admin");

  const handleCreateLink = async () => {
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const { createInviteLink } = await import("@/lib/queries");
      setLink(await createInviteLink(circle.id));
    } catch {
      setError("We couldn't create a link. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleTimeZone = async (value: string) => {
    setBusy(true);
    setError("");
    try {
      const { setTimeZone } = await import("@/lib/queries");
      await setTimeZone(circle.id, value);
      onTimeZone(value);
    } catch {
      setError("The time zone isn't changed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError("We couldn't copy the link. Select it and copy it yourself.");
    }
  };

  const handleRemove = async (member: CircleMember) => {
    const leaving = member.id === circle.currentUserId;
    setBusy(true);
    setError("");
    try {
      const { removeMember } = await import("@/lib/queries");
      await removeMember(circle.id, member.id);
      if (leaving) {
        window.location.reload();
        return;
      }
      onRemoved(member.id);
      setConfirming(null);
    } catch {
      setError(
        leaving
          ? "We couldn't remove you from the circle. Try again."
          : `We couldn't remove ${member.name}. They still have access. Try again.`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Family Circle</h2>

      {error && (
        <p role="alert" className="text-sm text-accent-red bg-accent-red-light rounded-lg px-3 py-2">{error}</p>
      )}

      <ul className="bg-card rounded-xl border border-card-border divide-y divide-card-border">
        {circle.members.map((m) => {
          const isMe = m.id === circle.currentUserId;
          const canRemove = m.id !== circle.createdBy && (isAdmin || isMe);
          return (
            <li key={m.id} className="p-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                  style={{ backgroundColor: m.avatarColor }}
                >
                  {m.name[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{m.name}{isMe && " (you)"}</p>
                  <p className="text-xs text-muted truncate">{m.email} &middot; {m.role === "admin" ? "Admin" : "Member"}</p>
                </div>
                {canRemove && confirming !== m.id && (
                  <button
                    onClick={() => setConfirming(m.id)}
                    className="text-sm text-accent-red font-medium cursor-pointer"
                    aria-label={isMe ? "Leave circle" : `Remove ${m.name}`}
                  >
                    {isMe ? "Leave" : "Remove"}
                  </button>
                )}
              </div>
              {confirming === m.id && (
                <div className="mt-3 bg-accent-red-light/50 rounded-lg p-3">
                  <p className="text-sm mb-3">
                    {isMe
                      ? `Leave this circle? You'll lose access to ${circle.recipientName}'s information.`
                      : `Remove ${m.name}? They'll lose access to ${circle.recipientName}'s information. Their past entries stay.`}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setConfirming(null)}
                      disabled={busy}
                      className="px-4 py-2 rounded-lg border border-card-border bg-card text-sm font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleRemove(m)}
                      disabled={busy}
                      className="px-4 py-2 rounded-lg bg-accent-red text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
                    >
                      {isMe ? "Yes, leave" : "Yes, remove"}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {isAdmin && (
        <div className="bg-card rounded-xl border border-card-border p-4">
          <label htmlFor="circle-time-zone" className="font-semibold text-sm mb-1 block">{circle.recipientName}&apos;s time zone</label>
          <p className="text-sm text-muted mb-3">
            Doses and days follow this clock for everyone in the circle.
            {!circle.timeZone && " It isn't set yet, so each person sees their own time zone."}
          </p>
          <TimeZoneSelect id="circle-time-zone" value={timeZone} onChange={handleTimeZone} disabled={busy} />
          {!circle.timeZone && (
            <button onClick={() => handleTimeZone(timeZone)} disabled={busy} className="mt-3 text-sm text-primary font-medium disabled:opacity-50 cursor-pointer">
              Use this time zone for everyone
            </button>
          )}
        </div>
      )}

      {isAdmin && (
        <div className="bg-card rounded-xl border border-card-border p-4">
          <h3 className="font-semibold text-sm mb-1">Invite someone</h3>
          <p className="text-sm text-muted mb-3">They join free. Each link works for one person and expires after 7 days.</p>
          {link && (
            <div className="mb-3">
              <p className="bg-muted-light rounded-lg px-3 py-2 text-sm font-mono break-all mb-2">{link}</p>
              <button onClick={handleCopy} className="text-sm text-primary font-medium cursor-pointer">
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          )}
          <button
            onClick={handleCreateLink}
            disabled={busy}
            className="bg-primary text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50 cursor-pointer"
          >
            {link ? "Create another link" : "Create invite link"}
          </button>
        </div>
      )}
    </div>
  );
}
