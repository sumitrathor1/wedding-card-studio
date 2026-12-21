"use client";

import { Plus, Trash2, Upload } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";

interface ServiceItem {
  id: string;
  module: string;
  title: string;
  vendorName: string;
  contactNumber: string;
  detailsJson: string;
  cost: number;
  advancePaid: number;
  status: string;
  referenceImageUrl: string;
  notes: string;
}

export function ServiceModuleManager({
  moduleKey,
  heading,
  subtitle,
  presets,
}: {
  moduleKey: string;
  heading: string;
  subtitle: string;
  presets: string[];
}) {
  const [items, setItems] = useState<ServiceItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: presets[0] || "",
    vendorName: "",
    contactNumber: "",
    cost: 0,
    advancePaid: 0,
    status: "Planned",
    referenceImageUrl: "",
    notes: "",
  });

  const load = useCallback(async () => {
    const res = await fetch(`/api/services?module=${moduleKey}`);
    const data = await res.json();
    if (res.ok) setItems(data.items || []);
  }, [moduleKey]);

  useEffect(() => {
    let active = true;
    fetch(`/api/services?module=${moduleKey}`)
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setItems(d.items || []);
      });
    return () => {
      active = false;
    };
  }, [moduleKey]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setForm((f) => ({ ...f, referenceImageUrl: data.url }));
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, module: moduleKey }),
    });
    if (res.ok) {
      setShowForm(false);
      setForm({
        title: presets[0] || "",
        vendorName: "",
        contactNumber: "",
        cost: 0,
        advancePaid: 0,
        status: "Planned",
        referenceImageUrl: "",
        notes: "",
      });
      load();
    }
  };

  const totalCost = items.reduce((s, i) => s + i.cost, 0);
  const totalAdv = items.reduce((s, i) => s + i.advancePaid, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            {heading}
          </h1>
          <p className="text-xs text-[#292020]/70">
            {subtitle} • Total: ₹{totalCost.toLocaleString("en-IN")} • Paid: ₹
            {totalAdv.toLocaleString("en-IN")}
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowForm((s) => !s)}
        >
          <Plus className="w-3.5 h-3.5" />
          Add Item
        </Button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-[#D6B879]/40 p-5 space-y-3"
        >
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setForm({ ...form, title: p })}
                className={`px-2.5 py-1 rounded-full text-xs border cursor-pointer ${
                  form.title === p
                    ? "bg-[#641E32] text-white border-[#641E32]"
                    : "bg-[#FFF9F0] text-zinc-700 border-zinc-200"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              required
              placeholder="Item / Package Title *"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <Input
              placeholder="Vendor Name"
              value={form.vendorName}
              onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
            />
            <Input
              placeholder="Contact Number"
              value={form.contactNumber}
              onChange={(e) =>
                setForm({ ...form, contactNumber: e.target.value })
              }
            />
            <Input
              type="number"
              placeholder="Total Cost (₹)"
              value={form.cost || ""}
              onChange={(e) =>
                setForm({ ...form, cost: Number(e.target.value) || 0 })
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
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              <option>Planned</option>
              <option>Booked</option>
              <option>In Progress</option>
              <option>Completed</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-zinc-200 text-xs cursor-pointer hover:bg-zinc-50">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? "Uploading..." : "Upload Reference Photo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUpload(f);
                }}
              />
            </label>
            {form.referenceImageUrl && (
              <span className="text-xs text-emerald-700">Photo attached</span>
            )}
          </div>

          <Textarea
            rows={2}
            placeholder="Specifications, equipment, or notes..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <Button type="submit" variant="primary">
            Save Item
          </Button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const remaining = Math.max(0, item.cost - item.advancePaid);
          return (
            <div
              key={item.id}
              className="rounded-2xl bg-white border border-[#D6B879]/35 overflow-hidden flex flex-col"
            >
              {item.referenceImageUrl && (
                <div className="aspect-[16/9] bg-zinc-100">
                  <img
                    src={item.referenceImageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="rose">{item.status}</Badge>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/services?id=${item.id}`, {
                          method: "DELETE",
                        });
                        load();
                      }}
                      className="text-zinc-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="text-sm font-semibold mt-1.5">{item.title}</h3>
                  {item.vendorName && (
                    <p className="text-xs text-zinc-500">
                      {item.vendorName}{" "}
                      {item.contactNumber ? `• ${item.contactNumber}` : ""}
                    </p>
                  )}
                  {item.notes && (
                    <p className="text-xs text-zinc-600 mt-1.5">{item.notes}</p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1 pt-2 border-t border-[#F5EDE2] text-[11px]">
                  <div>
                    <span className="text-zinc-400 block">Cost</span>
                    <span className="font-semibold">
                      ₹{item.cost.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-400 block">Paid</span>
                    <span className="font-semibold text-emerald-700">
                      ₹{item.advancePaid.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-400 block">Balance</span>
                    <span className="font-semibold text-rose-700">
                      ₹{remaining.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
