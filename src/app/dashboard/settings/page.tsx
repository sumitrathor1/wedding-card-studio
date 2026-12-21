"use client";

import { Check, KeyRound, ShieldAlert } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Button, Input } from "@/components/ui/primitives";

interface AuditEntry {
  id: string;
  userName: string;
  userPhone: string;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

export default function SettingsPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  useEffect(() => {
    fetch("/api/audit-logs").then(async (res) => {
      if (res.ok) {
        setIsSuperAdmin(true);
        const d = await res.json();
        setLogs(d.logs || []);
      }
    });
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Could not update password.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setMsg("Password updated successfully.");
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
          Security Settings &amp; Audit Logs
        </h1>
        <p className="text-xs text-[#292020]/70">
          Update your account password and review security audit trails
        </p>
      </div>

      <form
        onSubmit={handlePasswordChange}
        className="max-w-md rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3"
      >
        <h2 className="text-sm font-semibold text-[#641E32] flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          Change Password
        </h2>
        <Input
          required
          type="password"
          placeholder="Current Password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <Input
          required
          type="password"
          minLength={8}
          placeholder="New Password (min 8 characters)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        {err && <p className="text-xs text-red-600">{err}</p>}
        {msg && (
          <p className="text-xs text-emerald-700 inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> {msg}
          </p>
        )}
        <Button type="submit" variant="primary" size="sm">
          Update Password
        </Button>
      </form>

      {isSuperAdmin && (
        <section className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#641E32] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            Security &amp; Activity Audit Logs (Super Admin)
          </h2>
          <div className="max-h-96 overflow-y-auto divide-y divide-zinc-100 text-xs">
            {logs.map((l) => (
              <div key={l.id} className="py-2 flex justify-between gap-4">
                <div>
                  <span className="font-semibold text-[#641E32]">
                    {l.action}
                  </span>{" "}
                  • {l.details} ({l.userName} {l.userPhone})
                </div>
                <span className="text-zinc-400 shrink-0">
                  {new Date(l.createdAt).toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
