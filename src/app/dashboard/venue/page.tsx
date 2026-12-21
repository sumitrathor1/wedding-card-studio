"use client";

import { MapPin, Plus, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Button, Input, Textarea } from "@/components/ui/primitives";

interface VenueItem {
  id: string;
  venueName: string;
  contactPerson: string;
  phone: string;
  address: string;
  mapUrl: string;
  capacity: number;
  eventDate: string;
  totalCharges: number;
  advancePaid: number;
  facilitiesJson: string;
  notes: string;
}

const FACILITY_LIST = [
  "Guest Seating",
  "Stage Arrangement",
  "Mandap",
  "Parking",
  "Dining Area",
  "Green Rooms",
  "Generator",
  "Water Supply",
  "Toilets",
  "Decoration Arrangements",
];

export default function VenuePage() {
  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [facilities, setFacilities] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState({
    venueName: "",
    contactPerson: "",
    phone: "",
    address: "",
    mapUrl: "",
    capacity: 500,
    eventDate: "",
    totalCharges: 0,
    advancePaid: 0,
    notes: "",
  });

  const load = async () => {
    const res = await fetch("/api/venues");
    const data = await res.json();
    if (res.ok) setVenues(data.venues || []);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/venues")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setVenues(d.venues || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/venues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, facilitiesJson: facilities }),
    });
    if (res.ok) {
      setShowForm(false);
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Venue, Marriage Garden &amp; Tent Management
          </h1>
          <p className="text-xs text-[#292020]/70">
            Track venue capacity, charges, advance, and site facilities
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowForm((s) => !s)}
        >
          <Plus className="w-3.5 h-3.5" />
          Add Venue
        </Button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white border border-[#D6B879]/40 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              required
              placeholder="Venue / Garden Name *"
              value={form.venueName}
              onChange={(e) => setForm({ ...form, venueName: e.target.value })}
            />
            <Input
              placeholder="Contact Person"
              value={form.contactPerson}
              onChange={(e) =>
                setForm({ ...form, contactPerson: e.target.value })
              }
            />
            <Input
              placeholder="Phone Number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              placeholder="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <Input
              placeholder="Google Maps URL"
              value={form.mapUrl}
              onChange={(e) => setForm({ ...form, mapUrl: e.target.value })}
            />
            <Input
              type="number"
              placeholder="Capacity (Guests)"
              value={form.capacity || ""}
              onChange={(e) =>
                setForm({ ...form, capacity: Number(e.target.value) || 0 })
              }
            />
            <Input
              type="date"
              value={form.eventDate}
              onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
            />
            <Input
              type="number"
              placeholder="Total Charges (₹)"
              value={form.totalCharges || ""}
              onChange={(e) =>
                setForm({ ...form, totalCharges: Number(e.target.value) || 0 })
              }
            />
            <Input
              type="number"
              placeholder="Advance Paid (₹)"
              value={form.advancePaid || ""}
              onChange={(e) =>
                setForm({ ...form, advancePaid: Number(e.target.value) || 0 })
              }
            />
          </div>

          <div>
            <p className="text-xs font-semibold mb-2">Confirmed Facilities</p>
            <div className="flex flex-wrap gap-2">
              {FACILITY_LIST.map((f) => (
                <label
                  key={f}
                  className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-zinc-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(facilities[f])}
                    onChange={(e) =>
                      setFacilities({ ...facilities, [f]: e.target.checked })
                    }
                  />
                  {f}
                </label>
              ))}
            </div>
          </div>

          <Textarea
            rows={2}
            placeholder="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <Button type="submit" variant="primary">
            Save Venue
          </Button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {venues.map((v) => {
          const remaining = Math.max(0, v.totalCharges - v.advancePaid);
          return (
            <div
              key={v.id}
              className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-luxury text-lg font-semibold text-[#641E32]">
                    {v.venueName}
                  </h3>
                  <p className="text-xs text-zinc-500">
                    {v.contactPerson} • {v.phone} • Capacity: {v.capacity}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await fetch(`/api/venues?id=${v.id}`, { method: "DELETE" });
                    load();
                  }}
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                </Button>
              </div>
              {v.address && (
                <p className="text-xs flex items-center gap-1.5 text-zinc-600">
                  <MapPin className="w-3.5 h-3.5 text-[#641E32]" />
                  {v.address}
                </p>
              )}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F5EDE2] text-xs">
                <div>
                  <span className="text-zinc-500 block">Total</span>
                  <span className="font-semibold">
                    ₹{v.totalCharges.toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Advance</span>
                  <span className="font-semibold text-emerald-700">
                    ₹{v.advancePaid.toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Remaining</span>
                  <span className="font-semibold text-rose-700">
                    ₹{remaining.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
