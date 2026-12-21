"use client";

import { Calendar, Clock, MapPin, Plus, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";

interface EventItem {
  id: string;
  name: string;
  category: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  address: string;
  mapUrl: string;
  dressCode: string;
  budget: number;
  responsiblePerson: string;
  contactNumber: string;
  description: string;
  status: string;
  showOnPublic: boolean;
}

const EVENT_CATEGORIES = [
  "Roka Ceremony",
  "Engagement",
  "Haldi",
  "Mehendi",
  "Sangeet",
  "Wedding",
  "Barat",
  "Jaimala",
  "Pheras",
  "Reception",
  "Vidaai",
  "Other Custom Events",
];

export default function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [view, setView] = useState<"list" | "timeline">("list");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "Haldi",
    eventDate: "",
    startTime: "",
    endTime: "",
    venue: "",
    address: "",
    mapUrl: "",
    dressCode: "",
    budget: 0,
    responsiblePerson: "",
    contactNumber: "",
    description: "",
    status: "Planned",
    showOnPublic: true,
  });

  const load = async () => {
    const res = await fetch("/api/events");
    const data = await res.json();
    if (res.ok) setEvents(data.events || []);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/events")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setEvents(d.events || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowForm(false);
      setForm({
        name: "",
        category: "Haldi",
        eventDate: "",
        startTime: "",
        endTime: "",
        venue: "",
        address: "",
        mapUrl: "",
        dressCode: "",
        budget: 0,
        responsiblePerson: "",
        contactNumber: "",
        description: "",
        status: "Planned",
        showOnPublic: true,
      });
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Events &amp; Function Planner
          </h1>
          <p className="text-xs text-[#292020]/70">
            Manage Roka, Haldi, Mehendi, Sangeet, Barat, Pheras, and Reception
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={view === "list" ? "secondary" : "outline"}
            size="sm"
            onClick={() => setView("list")}
          >
            List View
          </Button>
          <Button
            variant={view === "timeline" ? "secondary" : "outline"}
            size="sm"
            onClick={() => setView("timeline")}
          >
            Timeline View
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowForm((s) => !s)}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Event
          </Button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-[#D6B879]/40 p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              required
              placeholder="Event Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {EVENT_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <Input
              required
              type="date"
              value={form.eventDate}
              onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
            />
            <Input
              type="time"
              placeholder="Start Time"
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            />
            <Input
              type="time"
              placeholder="End Time"
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
            />
            <Input
              placeholder="Venue Name"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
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
              placeholder="Dress Code"
              value={form.dressCode}
              onChange={(e) => setForm({ ...form, dressCode: e.target.value })}
            />
            <Input
              type="number"
              placeholder="Budget (₹)"
              value={form.budget || ""}
              onChange={(e) =>
                setForm({ ...form, budget: Number(e.target.value) || 0 })
              }
            />
            <Input
              placeholder="Responsible Person"
              value={form.responsiblePerson}
              onChange={(e) =>
                setForm({ ...form, responsiblePerson: e.target.value })
              }
            />
            <Input
              placeholder="Contact Number"
              value={form.contactNumber}
              onChange={(e) =>
                setForm({ ...form, contactNumber: e.target.value })
              }
            />
          </div>
          <Textarea
            rows={2}
            placeholder="Event Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={form.showOnPublic}
              onChange={(e) =>
                setForm({ ...form, showOnPublic: e.target.checked })
              }
            />
            Display on Public Wedding Website
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Event
            </Button>
          </div>
        </form>
      )}

      {events.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-[#D6B879] p-10 text-center text-xs text-zinc-500">
          No wedding events created yet. Click &ldquo;Add Event&rdquo; to
          schedule Haldi, Mehendi, Sangeet, Barat, and Wedding functions.
        </div>
      ) : (
        <div
          className={
            view === "timeline"
              ? "space-y-4 border-l-2 border-[#D6B879] pl-5 ml-2"
              : "grid grid-cols-1 md:grid-cols-2 gap-4"
          }
        >
          {events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="rose">{ev.category}</Badge>
                    <Badge variant="neutral">{ev.status}</Badge>
                    {ev.showOnPublic && <Badge variant="emerald">Public</Badge>}
                  </div>
                  <h3 className="font-luxury text-lg font-semibold mt-1.5">
                    {ev.name}
                  </h3>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    if (!window.confirm(`Delete event ${ev.name}?`)) return;
                    await fetch(`/api/events?id=${ev.id}`, {
                      method: "DELETE",
                    });
                    load();
                  }}
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                </Button>
              </div>

              <div className="text-xs text-zinc-600 space-y-1">
                <p className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#641E32]" />
                  {ev.eventDate}
                  {(ev.startTime || ev.endTime) && (
                    <>
                      <Clock className="w-3.5 h-3.5 text-[#641E32] ml-2" />
                      {ev.startTime}
                      {ev.endTime ? ` – ${ev.endTime}` : ""}
                    </>
                  )}
                </p>
                {ev.venue && (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#641E32]" />
                    {ev.venue} {ev.address ? `• ${ev.address}` : ""}
                  </p>
                )}
                {ev.responsiblePerson && (
                  <p>
                    Lead: {ev.responsiblePerson}{" "}
                    {ev.contactNumber ? `(${ev.contactNumber})` : ""}
                  </p>
                )}
                {ev.budget > 0 && (
                  <p className="font-medium text-[#641E32]">
                    Budget: ₹{ev.budget.toLocaleString("en-IN")}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
