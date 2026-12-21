"use client";

import { Plus, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Button, Input, Textarea } from "@/components/ui/primitives";

interface CateringItem {
  id: string;
  eventName: string;
  catererName: string;
  contactNumber: string;
  perPlatePrice: number;
  expectedGuests: number;
  finalGuests: number;
  advancePaid: number;
  menuItemsJson: string;
  notes: string;
}

const MENU_SECTIONS = [
  "Welcome Drinks",
  "Starters",
  "Main Course",
  "Roti and Bread",
  "Rice",
  "Desserts",
  "Ice Cream",
  "Live Counters",
  "Snacks",
  "Special Dietary Requirements",
];

export default function CateringPage() {
  const [menus, setMenus] = useState<CateringItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [menuSections, setMenuSections] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    eventName: "Wedding Dinner",
    catererName: "",
    contactNumber: "",
    perPlatePrice: 800,
    expectedGuests: 300,
    finalGuests: 300,
    advancePaid: 0,
    notes: "",
  });

  const load = async () => {
    const res = await fetch("/api/catering");
    const data = await res.json();
    if (res.ok) setMenus(data.menus || []);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/catering")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setMenus(d.menus || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const estimatedCost =
    form.perPlatePrice * (form.finalGuests || form.expectedGuests);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/catering", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, menuItemsJson: menuSections }),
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
            Catering &amp; Food Menu Planning
          </h1>
          <p className="text-xs text-[#292020]/70">
            Per-plate cost estimation, event-wise menus, and caterer payments
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowForm((s) => !s)}
        >
          <Plus className="w-3.5 h-3.5" />
          Add Event Menu
        </Button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-[#D6B879]/40 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              required
              placeholder="Event Name (e.g. Reception Dinner) *"
              value={form.eventName}
              onChange={(e) => setForm({ ...form, eventName: e.target.value })}
            />
            <Input
              placeholder="Caterer Name"
              value={form.catererName}
              onChange={(e) =>
                setForm({ ...form, catererName: e.target.value })
              }
            />
            <Input
              placeholder="Contact Number"
              value={form.contactNumber}
              onChange={(e) =>
                setForm({ ...form, contactNumber: e.target.value })
              }
            />
            <div>
              <label className="text-[11px] text-zinc-500">
                Per Plate Price (₹)
              </label>
              <Input
                type="number"
                value={form.perPlatePrice}
                onChange={(e) =>
                  setForm({
                    ...form,
                    perPlatePrice: Number(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-500">
                Expected Guests
              </label>
              <Input
                type="number"
                value={form.expectedGuests}
                onChange={(e) =>
                  setForm({
                    ...form,
                    expectedGuests: Number(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-500">Advance Paid (₹)</label>
              <Input
                type="number"
                value={form.advancePaid}
                onChange={(e) =>
                  setForm({
                    ...form,
                    advancePaid: Number(e.target.value) || 0,
                  })
                }
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/35 text-xs font-semibold text-[#641E32]">
            Auto-Calculated Estimated Catering Cost: ₹
            {estimatedCost.toLocaleString("en-IN")}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MENU_SECTIONS.map((sec) => (
              <div key={sec}>
                <label className="text-[11px] font-semibold text-zinc-700 block mb-1">
                  {sec}
                </label>
                <Input
                  placeholder={`Items for ${sec}...`}
                  value={menuSections[sec] || ""}
                  onChange={(e) =>
                    setMenuSections({ ...menuSections, [sec]: e.target.value })
                  }
                />
              </div>
            ))}
          </div>

          <Textarea
            rows={2}
            placeholder="Special notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <Button type="submit" variant="primary">
            Save Catering Menu
          </Button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {menus.map((m) => {
          const total = m.perPlatePrice * (m.finalGuests || m.expectedGuests);
          const remaining = Math.max(0, total - m.advancePaid);
          return (
            <div
              key={m.id}
              className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-luxury text-lg font-semibold text-[#641E32]">
                    {m.eventName}
                  </h3>
                  <p className="text-xs text-zinc-500">
                    {m.catererName || "Caterer TBD"} • ₹{m.perPlatePrice}/plate •{" "}
                    {m.expectedGuests} guests
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await fetch(`/api/catering?id=${m.id}`, {
                      method: "DELETE",
                    });
                    load();
                  }}
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F5EDE2] text-xs">
                <div>
                  <span className="text-zinc-500 block">Estimated</span>
                  <span className="font-semibold">
                    ₹{total.toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Advance</span>
                  <span className="font-semibold text-emerald-700">
                    ₹{m.advancePaid.toLocaleString("en-IN")}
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
