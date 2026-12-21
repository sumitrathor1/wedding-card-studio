"use client";

import {
  AlertTriangle,
  Download,
  Edit2,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, Input } from "@/components/ui/primitives";
import { parseCsvFile, parseExcelFile, triggerBlobDownload } from "@/lib/bulk/parsers";

interface GuestRow {
  id: string;
  fullName: string;
  phone: string;
  alternatePhone: string;
  address: string;
  city: string;
  familyName: string;
  category: string;
  familyMembers: number;
  relationship: string;
  invitationStatus: string;
  rsvpStatus: string;
  assignedEvents: string[];
  notes: string;
  isDuplicatePhone?: boolean;
}

const CATEGORIES = [
  "Family",
  "Relatives",
  "Friends",
  "Neighbours",
  "College Friends",
  "Business Contacts",
  "VIP Guests",
  "Other",
];

const INVITE_STATUSES = ["Not Sent", "Sent", "Delivered", "Confirmed"];
const RSVP_STATUSES = ["Pending", "Attending", "Not Attending", "Maybe"];

export default function GuestsPage() {
  const [guests, setGuests] = useState<GuestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    alternatePhone: "",
    address: "",
    city: "",
    familyName: "",
    category: "Family",
    familyMembers: 1,
    relationship: "",
    invitationStatus: "Not Sent",
    rsvpStatus: "Pending",
    notes: "",
  });

  const loadGuests = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/guests");
      const data = await res.json();
      if (res.ok) setGuests(data.guests || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/guests")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setGuests(d.guests || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (catFilter !== "All" && g.category !== catFilter) return false;
      if (statusFilter !== "All" && g.invitationStatus !== statusFilter)
        return false;
      if (q) {
        return (
          g.fullName.toLowerCase().includes(q) ||
          g.phone.includes(q) ||
          g.city.toLowerCase().includes(q) ||
          g.familyName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [guests, search, catFilter, statusFilter]);

  const stats = useMemo(() => {
    const totalPax = guests.reduce((s, g) => s + g.familyMembers, 0);
    const confirmed = guests.filter(
      (g) => g.invitationStatus === "Confirmed" || g.rsvpStatus === "Attending"
    ).length;
    const duplicates = guests.filter((g) => g.isDuplicatePhone).length;
    return { total: guests.length, totalPax, confirmed, duplicates };
  }, [guests]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const method = editingId ? "PATCH" : "POST";
    const payload = editingId ? { ...form, id: editingId } : form;
    const res = await fetch("/api/guests", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to save guest.");
      return;
    }
    setShowForm(false);
    setEditingId(null);
    setForm({
      fullName: "",
      phone: "",
      alternatePhone: "",
      address: "",
      city: "",
      familyName: "",
      category: "Family",
      familyMembers: 1,
      relationship: "",
      invitationStatus: "Not Sent",
      rsvpStatus: "Pending",
      notes: "",
    });
    loadGuests();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Remove this guest from the list?")) return;
    await fetch(`/api/guests?id=${id}`, { method: "DELETE" });
    loadGuests();
  };

  const handleBulkImport = async (file: File) => {
    setError(null);
    try {
      const lower = file.name.toLowerCase();
      const parsed = lower.endsWith(".csv")
        ? await parseCsvFile(file)
        : await parseExcelFile(file);

      const bulkGuests = parsed.rows.map((r) => ({
        fullName: r[0] || "",
        phone: r[1] || "",
        city: r[2] || "",
        category: r[3] || "Family",
        familyMembers: Number(r[4]) || 1,
      }));

      const res = await fetch("/api/guests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bulkGuests }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Import failed.");
        return;
      }
      loadGuests();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import file.");
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Full Name",
      "Phone",
      "City",
      "Category",
      "Members",
      "Invitation Status",
      "RSVP Status",
      "Notes",
    ];
    const rows = filtered.map((g) =>
      [
        g.fullName,
        g.phone,
        g.city,
        g.category,
        String(g.familyMembers),
        g.invitationStatus,
        g.rsvpStatus,
        g.notes,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    triggerBlobDownload(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
      "mohit-divya-guest-list.csv"
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Guest &amp; Contact Management
          </h1>
          <p className="text-xs text-[#292020]/70">
            {stats.total} entries • {stats.totalPax} total family members •{" "}
            {stats.confirmed} confirmed
            {stats.duplicates > 0 && (
              <span className="text-amber-700 font-medium">
                {" "}
                • {stats.duplicates} duplicate phone(s)
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleBulkImport(f);
              e.target.value = "";
            }}
          />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="w-3.5 h-3.5" />
            Import CSV/Excel
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingId(null);
              setShowForm((s) => !s);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Guest
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Add / Edit Guest Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white border border-[#D6B879]/40 p-5 space-y-4 shadow-sm"
        >
          <h2 className="text-sm font-semibold text-[#641E32]">
            {editingId ? "Edit Guest" : "Add New Guest"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              required
              placeholder="Full Name *"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
            <Input
              required
              placeholder="Mobile Number *"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              placeholder="Alternate Phone"
              value={form.alternatePhone}
              onChange={(e) =>
                setForm({ ...form, alternatePhone: e.target.value })
              }
            />
            <Input
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <Input
              placeholder="Family Name"
              value={form.familyName}
              onChange={(e) => setForm({ ...form, familyName: e.target.value })}
            />
            <Input
              placeholder="Relationship"
              value={form.relationship}
              onChange={(e) =>
                setForm({ ...form, relationship: e.target.value })
              }
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <Input
              type="number"
              min={1}
              placeholder="Family Members"
              value={form.familyMembers}
              onChange={(e) =>
                setForm({
                  ...form,
                  familyMembers: Math.max(1, Number(e.target.value) || 1),
                })
              }
            />
            <select
              value={form.invitationStatus}
              onChange={(e) =>
                setForm({ ...form, invitationStatus: e.target.value })
              }
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {INVITE_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              placeholder="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <Input
              placeholder="Special Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingId ? "Update Guest" : "Save Guest"}
            </Button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, city, family..."
            className="pl-9"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-9 rounded-lg border border-zinc-200 px-3 text-xs bg-white"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-zinc-200 px-3 text-xs bg-white"
        >
          <option value="All">All Invite Statuses</option>
          {INVITE_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Guest Table */}
      <div className="rounded-2xl bg-white border border-[#D6B879]/35 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F5EDE2] text-[#641E32] border-b border-[#D6B879]/30">
              <tr>
                <th className="p-3 text-left font-semibold">Guest Name</th>
                <th className="p-3 text-left font-semibold">Phone &amp; Contact</th>
                <th className="p-3 text-left font-semibold">Category / City</th>
                <th className="p-3 text-left font-semibold">Pax</th>
                <th className="p-3 text-left font-semibold">Invite Status</th>
                <th className="p-3 text-left font-semibold">RSVP</th>
                <th className="p-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-zinc-400">
                    Loading guests...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-zinc-500">
                    No guests found. Add guests manually or import a CSV/Excel
                    sheet.
                  </td>
                </tr>
              ) : (
                filtered.map((g) => (
                  <tr key={g.id} className="hover:bg-[#FFF9F0]">
                    <td className="p-3">
                      <p className="font-semibold text-[#292020]">
                        {g.fullName}
                      </p>
                      {g.familyName && (
                        <p className="text-[11px] text-zinc-500">
                          {g.familyName}
                        </p>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <a
                          href={`tel:+91${g.phone}`}
                          onClick={(e) => {
                            if (
                              !window.confirm(
                                `Call ${g.fullName} at +91 ${g.phone}?`
                              )
                            ) {
                              e.preventDefault();
                            }
                          }}
                          className="inline-flex items-center gap-1 text-[#641E32] font-medium hover:underline"
                        >
                          <Phone className="w-3 h-3" />
                          {g.phone}
                        </a>
                        <a
                          href={`https://wa.me/91${g.phone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Message on WhatsApp"
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WA
                        </a>
                        {g.isDuplicatePhone && (
                          <Badge variant="amber">
                            <AlertTriangle className="w-3 h-3 mr-0.5" />
                            Dup
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <Badge variant="neutral">{g.category}</Badge>
                      {g.city && (
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          {g.city}
                        </p>
                      )}
                    </td>
                    <td className="p-3 font-medium">{g.familyMembers}</td>
                    <td className="p-3">
                      <select
                        value={g.invitationStatus}
                        onChange={async (e) => {
                          await fetch("/api/guests", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              id: g.id,
                              invitationStatus: e.target.value,
                            }),
                          });
                          loadGuests();
                        }}
                        className="h-7 rounded border border-zinc-200 bg-white px-1.5 text-[11px]"
                      >
                        {INVITE_STATUSES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <select
                        value={g.rsvpStatus}
                        onChange={async (e) => {
                          await fetch("/api/guests", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              id: g.id,
                              rsvpStatus: e.target.value,
                            }),
                          });
                          loadGuests();
                        }}
                        className="h-7 rounded border border-zinc-200 bg-white px-1.5 text-[11px]"
                      >
                        {RSVP_STATUSES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setEditingId(g.id);
                            setForm({
                              fullName: g.fullName,
                              phone: g.phone,
                              alternatePhone: g.alternatePhone,
                              address: g.address,
                              city: g.city,
                              familyName: g.familyName,
                              category: g.category,
                              familyMembers: g.familyMembers,
                              relationship: g.relationship,
                              invitationStatus: g.invitationStatus,
                              rsvpStatus: g.rsvpStatus,
                              notes: g.notes,
                            });
                            setShowForm(true);
                          }}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDelete(g.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
