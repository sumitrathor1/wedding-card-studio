"use client";

import { KeyRound, Plus, Shield, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Badge, Button, Input } from "@/components/ui/primitives";
import { ALL_ADMIN_MODULES } from "@/lib/auth/types";

interface AdminUser {
  id: string;
  name: string;
  phone: string;
  role: string;
  isActive: boolean;
  permissions: Array<{
    module: string;
    canView: boolean;
    canEdit: boolean;
    canDelete: boolean;
  }>;
}

const DEFAULT_MODULES = [
  "guests",
  "events",
  "vendors",
  "expenses",
  "invitations",
  "rsvp",
];

export default function AdminManagementPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [selectedModules, setSelectedModules] =
    useState<string[]>(DEFAULT_MODULES);

  const load = async () => {
    try {
      const res = await fetch("/api/admins");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Super Admin access required.");
      } else {
        setUsers(data.users || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admins")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) setError(data.error || "Super Admin access required.");
        else setUsers(data.users || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const permissions = selectedModules.map((m) => ({
      module: m,
      canView: true,
      canEdit: true,
      canDelete: false,
    }));

    const res = await fetch("/api/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, password, permissions }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create admin.");
      return;
    }
    setName("");
    setPhone("");
    setPassword("");
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
          Admin &amp; Role Management
        </h1>
        <p className="text-xs text-[#292020]/70">
          Super Admin only: Create family admin accounts, assign module
          permissions, reset passwords, or deactivate access.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Create Admin */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-[#641E32] flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Create New Admin Account
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            required
            placeholder="10-digit Indian Mobile"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            required
            type="password"
            minLength={8}
            placeholder="Password (min 8 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div>
          <p className="text-xs font-semibold text-zinc-700 mb-2">
            Module Permissions
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ALL_ADMIN_MODULES.map((mod) => {
              const active = selectedModules.includes(mod);
              return (
                <button
                  key={mod}
                  type="button"
                  onClick={() =>
                    setSelectedModules((prev) =>
                      prev.includes(mod)
                        ? prev.filter((m) => m !== mod)
                        : [...prev, mod]
                    )
                  }
                  className={`px-2.5 py-1 rounded-full text-xs border cursor-pointer ${
                    active
                      ? "bg-[#641E32] text-white border-[#641E32]"
                      : "bg-white text-zinc-600 border-zinc-200"
                  }`}
                >
                  {mod}
                </button>
              );
            })}
          </div>
        </div>

        <Button type="submit" variant="primary">
          Create Admin Account
        </Button>
      </form>

      {/* Existing Admins */}
      <div className="space-y-3">
        {loading ? (
          <p className="text-xs text-zinc-500">Loading accounts...</p>
        ) : (
          users.map((u) => (
            <div
              key={u.id}
              className="rounded-2xl bg-white border border-[#D6B879]/35 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#641E32]" />
                  <span className="text-sm font-semibold">{u.name}</span>
                  <Badge variant={u.role === "SUPER_ADMIN" ? "rose" : "neutral"}>
                    {u.role}
                  </Badge>
                  <Badge variant={u.isActive ? "emerald" : "red"}>
                    {u.isActive ? "Active" : "Disabled"}
                  </Badge>
                </div>
                <p className="text-xs text-zinc-500 mt-1">
                  Phone: {u.phone} • Permissions:{" "}
                  {u.role === "SUPER_ADMIN"
                    ? "All Modules (Full Access)"
                    : u.permissions.map((p) => p.module).join(", ") || "None"}
                </p>
              </div>

              {u.role !== "SUPER_ADMIN" && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const newPassword = window.prompt(
                        `Enter new password (min 8 chars) for ${u.name}:`
                      );
                      if (!newPassword || newPassword.length < 8) return;
                      await fetch(`/api/admins/${u.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ newPassword }),
                      });
                      alert("Password reset successfully.");
                    }}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Reset Password
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await fetch(`/api/admins/${u.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ isActive: !u.isActive }),
                      });
                      load();
                    }}
                  >
                    {u.isActive ? "Deactivate" : "Activate"}
                  </Button>
                  <Button
                    size="icon"
                    variant="danger"
                    onClick={async () => {
                      if (!window.confirm(`Delete admin ${u.name}?`)) return;
                      await fetch(`/api/admins/${u.id}`, { method: "DELETE" });
                      load();
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
