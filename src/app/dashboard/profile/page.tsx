"use client";

import { Check, Save } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Button, Input, Textarea } from "@/components/ui/primitives";

export default function WeddingProfilePage() {
  const [form, setForm] = useState({
    groomName: "Mohit Rathor",
    brideName: "Divya Rathor",
    weddingDate: "2026-12-12T19:00:00",
    heroHeading: "Two Souls, One Beautiful Journey",
    heroSubheading: "Together Forever",
    heroQuote: "",
    venueSummary: "",
    totalBudget: 1500000,
    footerNote: "Made with Love",
    rsvpEnabled: true,
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/wedding-profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.profile) setForm(d.profile);
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    await fetch("/api/wedding-profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaved(true);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
          Wedding Profile &amp; Countdown Settings
        </h1>
        <p className="text-xs text-[#292020]/70">
          Configure couple names, wedding date for the live countdown, and
          overall budget.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white border border-[#D6B879]/35 p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold block mb-1">
              Groom Name
            </label>
            <Input
              value={form.groomName}
              onChange={(e) => setForm({ ...form, groomName: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">
              Bride Name
            </label>
            <Input
              value={form.brideName}
              onChange={(e) => setForm({ ...form, brideName: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">
              Wedding Date &amp; Time (ISO)
            </label>
            <Input
              type="datetime-local"
              value={form.weddingDate.slice(0, 16)}
              onChange={(e) =>
                setForm({ ...form, weddingDate: e.target.value })
              }
            />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">
              Total Wedding Budget (₹)
            </label>
            <Input
              type="number"
              value={form.totalBudget}
              onChange={(e) =>
                setForm({ ...form, totalBudget: Number(e.target.value) || 0 })
              }
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold block mb-1">
            Hero Heading
          </label>
          <Input
            value={form.heroHeading}
            onChange={(e) => setForm({ ...form, heroHeading: e.target.value })}
          />
        </div>

        <div>
          <label className="text-xs font-semibold block mb-1">
            Hero Quote
          </label>
          <Textarea
            rows={2}
            value={form.heroQuote}
            onChange={(e) => setForm({ ...form, heroQuote: e.target.value })}
          />
        </div>

        <div>
          <label className="text-xs font-semibold block mb-1">
            Venue Summary
          </label>
          <Input
            value={form.venueSummary}
            onChange={(e) => setForm({ ...form, venueSummary: e.target.value })}
          />
        </div>

        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={form.rsvpEnabled}
            onChange={(e) =>
              setForm({ ...form, rsvpEnabled: e.target.checked })
            }
          />
          Enable Public RSVP Form on Wedding Website
        </label>

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" variant="primary">
            <Save className="w-4 h-4" />
            Save Wedding Profile
          </Button>
          {saved && (
            <span className="text-xs text-emerald-700 inline-flex items-center gap-1">
              <Check className="w-4 h-4" /> Saved
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
