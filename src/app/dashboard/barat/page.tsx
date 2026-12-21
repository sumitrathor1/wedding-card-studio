"use client";

import { Check, Save } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Button, Input, Textarea } from "@/components/ui/primitives";

interface BaratService {
  booked: boolean;
  vendor: string;
  cost: number;
}

interface ChecklistItem {
  id: string;
  title: string;
  done: boolean;
}

const SERVICE_LABELS: Array<{ key: string; label: string }> = [
  { key: "bandParty", label: "Band Party & Brass" },
  { key: "dhol", label: "Dhol Players" },
  { key: "horse", label: "Ghodi / Horse" },
  { key: "decoratedVehicle", label: "Decorated Groom Vehicle" },
  { key: "danceGroup", label: "Dance Group" },
  { key: "fireworks", label: "Fireworks (Legally Permitted)" },
  { key: "transportation", label: "Barat Guest Transportation" },
];

export default function BaratPage() {
  const [form, setForm] = useState({
    startingLocation: "",
    destination: "",
    reportingTime: "",
    departureTime: "",
    expectedArrivalTime: "",
    route: "",
    vehicleDetails: "",
    responsiblePerson: "",
    contactNumber: "",
    vehicleCount: 0,
    guestCount: 0,
  });
  const [services, setServices] = useState<Record<string, BaratService>>({});
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/barat")
      .then((r) => r.json())
      .then((d) => {
        if (d.barat) {
          setForm({
            startingLocation: d.barat.startingLocation || "",
            destination: d.barat.destination || "",
            reportingTime: d.barat.reportingTime || "",
            departureTime: d.barat.departureTime || "",
            expectedArrivalTime: d.barat.expectedArrivalTime || "",
            route: d.barat.route || "",
            vehicleDetails: d.barat.vehicleDetails || "",
            responsiblePerson: d.barat.responsiblePerson || "",
            contactNumber: d.barat.contactNumber || "",
            vehicleCount: d.barat.vehicleCount || 0,
            guestCount: d.barat.guestCount || 0,
          });
          try {
            setServices(JSON.parse(d.barat.servicesJson || "{}"));
          } catch {}
          try {
            setChecklist(JSON.parse(d.barat.checklistJson || "[]"));
          } catch {}
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    await fetch("/api/barat", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        servicesJson: services,
        checklistJson: checklist,
      }),
    });
    setSaved(true);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Barat Procession &amp; Logistics
          </h1>
          <p className="text-xs text-[#292020]/70">
            Coordinate route, timings, band, dhol, ghodi, vehicles, and Barat
            checklist
          </p>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="text-xs text-emerald-700 inline-flex items-center gap-1">
              <Check className="w-4 h-4" /> Saved
            </span>
          )}
          <Button type="submit" variant="primary">
            <Save className="w-4 h-4" />
            Save Barat Plan
          </Button>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Input
          placeholder="Starting Location"
          value={form.startingLocation}
          onChange={(e) =>
            setForm({ ...form, startingLocation: e.target.value })
          }
        />
        <Input
          placeholder="Destination (Marriage Garden)"
          value={form.destination}
          onChange={(e) => setForm({ ...form, destination: e.target.value })}
        />
        <Input
          placeholder="Responsible Person"
          value={form.responsiblePerson}
          onChange={(e) =>
            setForm({ ...form, responsiblePerson: e.target.value })
          }
        />
        <Input
          placeholder="Reporting Time (e.g. 5:30 PM)"
          value={form.reportingTime}
          onChange={(e) => setForm({ ...form, reportingTime: e.target.value })}
        />
        <Input
          placeholder="Departure Time (e.g. 6:30 PM)"
          value={form.departureTime}
          onChange={(e) => setForm({ ...form, departureTime: e.target.value })}
        />
        <Input
          placeholder="Expected Arrival Time"
          value={form.expectedArrivalTime}
          onChange={(e) =>
            setForm({ ...form, expectedArrivalTime: e.target.value })
          }
        />
        <Input
          placeholder="Contact Number"
          value={form.contactNumber}
          onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
        />
        <Input
          type="number"
          placeholder="Vehicle Count"
          value={form.vehicleCount || ""}
          onChange={(e) =>
            setForm({ ...form, vehicleCount: Number(e.target.value) || 0 })
          }
        />
        <Input
          type="number"
          placeholder="Expected Barat Guest Count"
          value={form.guestCount || ""}
          onChange={(e) =>
            setForm({ ...form, guestCount: Number(e.target.value) || 0 })
          }
        />
        <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Textarea
            rows={2}
            placeholder="Barat Route Details"
            value={form.route}
            onChange={(e) => setForm({ ...form, route: e.target.value })}
          />
          <Textarea
            rows={2}
            placeholder="Vehicle Details (Cars, Buses, Tempo)"
            value={form.vehicleDetails}
            onChange={(e) =>
              setForm({ ...form, vehicleDetails: e.target.value })
            }
          />
        </div>
      </div>

      {/* Services */}
      <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#641E32]">
          Barat Services &amp; Vendors
        </h2>
        <div className="space-y-2.5">
          {SERVICE_LABELS.map(({ key, label }) => {
            const item = services[key] || { booked: false, vendor: "", cost: 0 };
            return (
              <div
                key={key}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/25"
              >
                <label className="sm:col-span-4 flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.booked}
                    onChange={(e) =>
                      setServices({
                        ...services,
                        [key]: { ...item, booked: e.target.checked },
                      })
                    }
                  />
                  {label}
                </label>
                <div className="sm:col-span-5">
                  <Input
                    placeholder="Vendor Name & Phone"
                    value={item.vendor}
                    onChange={(e) =>
                      setServices({
                        ...services,
                        [key]: { ...item, vendor: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    type="number"
                    placeholder="Cost (₹)"
                    value={item.cost || ""}
                    onChange={(e) =>
                      setServices({
                        ...services,
                        [key]: { ...item, cost: Number(e.target.value) || 0 },
                      })
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Checklist */}
      <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#641E32]">Barat Checklist</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {checklist.map((c) => (
            <label
              key={c.id}
              className="flex items-center gap-2 p-2.5 rounded-xl border border-zinc-200 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={c.done}
                onChange={(e) =>
                  setChecklist((prev) =>
                    prev.map((x) =>
                      x.id === c.id ? { ...x, done: e.target.checked } : x
                    )
                  )
                }
              />
              <span className={c.done ? "line-through text-zinc-400" : ""}>
                {c.title}
              </span>
            </label>
          ))}
        </div>
      </div>
    </form>
  );
}
