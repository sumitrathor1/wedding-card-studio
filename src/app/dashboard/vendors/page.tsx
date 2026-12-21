"use client";

import { MessageCircle, Phone, Plus, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";

interface VendorItem {
  id: string;
  vendorName: string;
  businessName: string;
  phone: string;
  category: string;
  quotedPrice: number;
  finalPrice: number;
  advancePaid: number;
  serviceDate: string;
  status: string;
  notes: string;
}

const VENDOR_CATEGORIES = [
  "Wedding Planner",
  "Caterer",
  "DJ",
  "Band Party",
  "Dhol",
  "Decorator",
  "Lighting",
  "Sound System",
  "Garden",
  "Marriage Garden",
  "Tent House",
  "Photographer",
  "Videographer",
  "Makeup Artist",
  "Mehendi Artist",
  "Florist",
  "Transport",
  "Horse Provider",
  "Furniture",
  "Generator",
  "Security",
  "Other",
];

const VENDOR_STATUSES = [
  "Not Contacted",
  "Contacted",
  "Quotation Received",
  "Negotiation",
  "Booked",
  "Completed",
  "Cancelled",
];

export default function VendorsPage() {
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [catFilter, setCatFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    vendorName: "",
    businessName: "",
    phone: "",
    category: "Caterer",
    quotedPrice: 0,
    finalPrice: 0,
    advancePaid: 0,
    serviceDate: "",
    status: "Booked",
    notes: "",
  });

  const load = async () => {
    const res = await fetch("/api/vendors");
    const data = await res.json();
    if (res.ok) setVendors(data.vendors || []);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/vendors")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setVendors(d.vendors || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowForm(false);
      setForm({
        vendorName: "",
        businessName: "",
        phone: "",
        category: "Caterer",
        quotedPrice: 0,
        finalPrice: 0,
        advancePaid: 0,
        serviceDate: "",
        status: "Booked",
        notes: "",
      });
      load();
    }
  };

  const filtered =
    catFilter === "All"
      ? vendors
      : vendors.filter((v) => v.category === catFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Vendor Management
          </h1>
          <p className="text-xs text-[#292020]/70">
            Track bookings, quotations, final prices, advance payments, and
            remaining balances
          </p>
        </div>
        <div className="flex gap-2">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-9 rounded-lg border border-zinc-200 px-3 text-xs bg-white"
          >
            <option value="All">All Categories</option>
            {VENDOR_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowForm((s) => !s)}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Vendor
          </Button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white border border-[#D6B879]/40 p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              required
              placeholder="Vendor / Contact Name *"
              value={form.vendorName}
              onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
            />
            <Input
              placeholder="Business Name"
              value={form.businessName}
              onChange={(e) =>
                setForm({ ...form, businessName: e.target.value })
              }
            />
            <Input
              required
              placeholder="Phone Number *"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {VENDOR_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {VENDOR_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <Input
              type="date"
              value={form.serviceDate}
              onChange={(e) =>
                setForm({ ...form, serviceDate: e.target.value })
              }
            />
            <Input
              type="number"
              placeholder="Quoted Price (₹)"
              value={form.quotedPrice || ""}
              onChange={(e) =>
                setForm({ ...form, quotedPrice: Number(e.target.value) || 0 })
              }
            />
            <Input
              type="number"
              placeholder="Final Agreed Price (₹)"
              value={form.finalPrice || ""}
              onChange={(e) =>
                setForm({ ...form, finalPrice: Number(e.target.value) || 0 })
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
          <Textarea
            rows={2}
            placeholder="Contract details or notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Vendor
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((v) => {
          const total = v.finalPrice || v.quotedPrice;
          const remaining = Math.max(0, total - v.advancePaid);
          return (
            <div
              key={v.id}
              className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="rose">{v.category}</Badge>
                    <Badge variant="neutral">{v.status}</Badge>
                  </div>
                  <h3 className="text-base font-semibold mt-1">
                    {v.vendorName}
                  </h3>
                  {v.businessName && (
                    <p className="text-xs text-zinc-500">{v.businessName}</p>
                  )}
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    if (!window.confirm(`Delete vendor ${v.vendorName}?`)) return;
                    await fetch(`/api/vendors?id=${v.id}`, {
                      method: "DELETE",
                    });
                    load();
                  }}
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                </Button>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <a
                  href={`tel:+91${v.phone}`}
                  className="inline-flex items-center gap-1 text-[#641E32] font-medium hover:underline"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {v.phone}
                </a>
                <a
                  href={`https://wa.me/91${v.phone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-700 font-medium hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F5EDE2] text-xs">
                <div>
                  <span className="text-zinc-500 block">Agreed</span>
                  <span className="font-semibold">
                    ₹{total.toLocaleString("en-IN")}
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
