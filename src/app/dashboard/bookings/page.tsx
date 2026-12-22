"use client";

import {
  Camera,
  CheckCircle2,
  Edit2,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";
import { extractBillDetailsFromImage } from "@/lib/image/billOcr";

interface BookingRecord {
  id: string;
  vendorName: string;
  category: string;
  phone: string;
  finalPrice: number;
  quotedPrice: number;
  advancePaid: number;
  bookingDate: string; // Advance date
  notes: string;
  attachmentUrl: string;
  status: string;
}

const BOOKING_CATEGORIES = [
  "Barat",
  "DJ & Sound",
  "Lighting",
  "Decoration",
  "Venue & Garden",
  "Catering",
  "Photography",
  "Travel & Stay",
  "Shopping",
  "Other",
];

const fmt = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export default function UnifiedBookingsPage() {
  const [records, setRecords] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [ocrState, setOcrState] = useState<{
    running: boolean;
    pct: number;
    message: string | null;
  }>({ running: false, pct: 0, message: null });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState({
    category: "Venue & Garden",
    vendorName: "",
    phone: "",
    totalAmount: "",
    advancePaid: "",
    advanceDate: new Date().toISOString().slice(0, 10),
    notes: "",
    attachmentUrl: "",
  });

  const loadRecords = async () => {
    try {
      const res = await fetch("/api/vendors");
      const data = await res.json();
      if (res.ok) setRecords(data.vendors || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/vendors")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setRecords(d.vendors || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePhotoUploadAndOcr = async (file: File) => {
    setError(null);
    setUploading(true);
    setOcrState({ running: true, pct: 0, message: "Uploading & reading photo..." });

    try {
      // 1. Upload photo to server
      const fd = new FormData();
      fd.append("file", file);
      const upRes = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) {
        setError(upData.error || "Could not upload photo.");
      } else if (upData.url) {
        setForm((prev) => ({ ...prev, attachmentUrl: upData.url }));
      }
      setUploading(false);

      // 2. Run browser OCR if it's an image
      if (file.type.startsWith("image/")) {
        const extracted = await extractBillDetailsFromImage(file, (pct) => {
          setOcrState({
            running: true,
            pct,
            message: `Reading details from photo (${pct}%)...`,
          });
        });

        setForm((prev) => ({
          ...prev,
          vendorName: prev.vendorName || extracted.title,
          phone: prev.phone || extracted.phone,
          totalAmount:
            prev.totalAmount ||
            (extracted.totalAmount ? String(extracted.totalAmount) : ""),
          advancePaid:
            prev.advancePaid ||
            (extracted.advancePaid ? String(extracted.advancePaid) : ""),
          advanceDate: extracted.advanceDate || prev.advanceDate,
          notes: prev.notes || extracted.details,
        }));

        setOcrState({
          running: false,
          pct: 100,
          message:
            "Photo uploaded & details auto-filled! Please verify or edit manually if needed.",
        });
      } else {
        setOcrState({
          running: false,
          pct: 100,
          message: "File uploaded! Enter details manually below.",
        });
      }
    } catch {
      setUploading(false);
      setOcrState({
        running: false,
        pct: 0,
        message: "Photo uploaded. Auto-read could not extract text — please enter details manually.",
      });
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setOcrState({ running: false, pct: 0, message: null });
    setForm({
      category: "Venue & Garden",
      vendorName: "",
      phone: "",
      totalAmount: "",
      advancePaid: "",
      advanceDate: new Date().toISOString().slice(0, 10),
      notes: "",
      attachmentUrl: "",
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const total = Number(form.totalAmount) || 0;
      const adv = Number(form.advancePaid) || 0;
      const status =
        total > 0 && adv >= total
          ? "Paid"
          : adv > 0
          ? "Booked"
          : "Planned";

      const payload = {
        id: editingId ?? undefined,
        vendorName: form.vendorName.trim(),
        category: form.category,
        phone: form.phone.trim() || "N/A",
        finalPrice: total,
        quotedPrice: total,
        advancePaid: adv,
        bookingDate: form.advanceDate,
        notes: form.notes.trim(),
        attachmentUrl: form.attachmentUrl,
        status,
      };

      const res = await fetch("/api/vendors", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save booking.");
        return;
      }
      resetForm();
      loadRecords();
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (catFilter !== "All" && r.category !== catFilter) return false;
      if (q) {
        return (
          r.vendorName.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [records, catFilter, search]);

  const totals = useMemo(() => {
    const total = records.reduce(
      (s, r) => s + (r.finalPrice || r.quotedPrice || 0),
      0
    );
    const advance = records.reduce((s, r) => s + (r.advancePaid || 0), 0);
    return { total, advance, remaining: Math.max(0, total - advance) };
  }, [records]);

  const formRemaining = Math.max(
    0,
    (Number(form.totalAmount) || 0) - (Number(form.advancePaid) || 0)
  );

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Wedding Bookings, Bills &amp; Expenses
          </h1>
          <p className="text-xs text-[#292020]/70">
            One simple page for Barat, DJ, Decoration, Venue, Catering,
            Photography, Travel &amp; Shopping
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-4">
          <p className="text-[11px] text-zinc-500">Total Amount</p>
          <p className="text-base sm:text-lg font-semibold text-[#292020] mt-0.5">
            {fmt(totals.total)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-4">
          <p className="text-[11px] text-zinc-500">Advance Paid</p>
          <p className="text-base sm:text-lg font-semibold text-emerald-700 mt-0.5">
            {fmt(totals.advance)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-4">
          <p className="text-[11px] text-zinc-500">Remaining Balance</p>
          <p className="text-base sm:text-lg font-semibold text-rose-700 mt-0.5">
            {fmt(totals.remaining)}
          </p>
        </div>
      </div>

      {/* Add / Upload Photo Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white border border-[#D6B879]/40 p-5 space-y-4 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#641E32] flex items-center gap-2">
            <Camera className="w-4 h-4" />
            {editingId ? "Edit Booking / Bill" : "Add Booking or Upload Bill Photo"}
          </h2>
          {editingId && (
            <Button type="button" size="sm" variant="ghost" onClick={resetForm}>
              Cancel Edit
            </Button>
          )}
        </div>

        {/* Photo Upload Zone with Auto-OCR */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handlePhotoUploadAndOcr(f);
            e.target.value = "";
          }}
        />
        <div
          onClick={() => photoInputRef.current?.click()}
          className="rounded-xl border-2 border-dashed border-[#D6B879] bg-[#FFF9F0] hover:bg-[#F5EDE2]/60 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#641E32] text-[#D6B879] flex items-center justify-center shrink-0">
              {uploading || ocrState.running ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <UploadCloud className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#641E32]">
                Upload Bill / Receipt / Visiting Card Photo
              </p>
              <p className="text-[11px] text-[#292020]/70">
                Auto-reads phone, amount, advance &amp; details from photo (or
                edit manually below)
              </p>
            </div>
          </div>

          {form.attachmentUrl && (
            <div className="flex items-center gap-2 shrink-0">
              <img
                src={form.attachmentUrl}
                alt="Uploaded bill"
                className="w-12 h-12 rounded-lg object-cover border border-zinc-200"
              />
              <Badge variant="emerald">Photo Attached</Badge>
            </div>
          )}
        </div>

        {ocrState.message && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            {ocrState.running ? (
              <Sparkles className="w-4 h-4 shrink-0 animate-pulse" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{ocrState.message}</span>
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="h-9 w-full rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {BOOKING_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
              Vendor / Work Name *
            </label>
            <Input
              required
              placeholder="e.g. Royal Marriage Garden / DJ"
              value={form.vendorName}
              onChange={(e) =>
                setForm({ ...form, vendorName: e.target.value })
              }
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
              Phone Number
            </label>
            <Input
              placeholder="10-digit mobile number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
              Total Amount (₹)
            </label>
            <Input
              type="number"
              placeholder="0"
              value={form.totalAmount}
              onChange={(e) =>
                setForm({ ...form, totalAmount: e.target.value })
              }
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
              Advance Paid (₹)
            </label>
            <Input
              type="number"
              placeholder="0"
              value={form.advancePaid}
              onChange={(e) =>
                setForm({ ...form, advancePaid: e.target.value })
              }
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
              Advance Paid Date (Kab diya)
            </label>
            <Input
              type="date"
              value={form.advanceDate}
              onChange={(e) =>
                setForm({ ...form, advanceDate: e.target.value })
              }
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-semibold text-zinc-600">
              Details / Notes
            </label>
            <span className="text-[11px] font-semibold text-[#641E32]">
              Remaining Balance: {fmt(formRemaining)}
            </span>
          </div>
          <Textarea
            rows={3}
            placeholder="Write details, items, venue/barat notes, or edit extracted photo text..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>

        <Button type="submit" variant="primary" disabled={saving}>
          <Plus className="w-4 h-4" />
          {saving
            ? "Saving..."
            : editingId
            ? "Update Entry"
            : "Save Booking & Bill"}
        </Button>
      </form>

      {/* Filter & Search */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {["All", ...BOOKING_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                catFilter === cat
                  ? "bg-[#641E32] text-white border-[#641E32]"
                  : "bg-white text-zinc-700 border-zinc-200 hover:bg-[#F5EDE2]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendor, phone, or details..."
            className="pl-9"
          />
        </div>
      </div>

      {/* Saved Bookings List */}
      {loading ? (
        <p className="text-xs text-zinc-500">Loading entries...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-[#D6B879] p-10 text-center text-xs text-zinc-500">
          No bookings or bills added yet. Upload a photo or fill the form above.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const total = item.finalPrice || item.quotedPrice || 0;
            const remaining = Math.max(0, total - (item.advancePaid || 0));
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white border border-[#D6B879]/35 p-4 flex gap-3.5 shadow-2xs"
              >
                {item.attachmentUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewPhoto(item.attachmentUrl)}
                    className="w-20 h-24 rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200 shrink-0 cursor-pointer"
                    title="Click to view full photo"
                  >
                    <img
                      src={item.attachmentUrl}
                      alt={item.vendorName}
                      className="w-full h-full object-cover"
                    />
                  </button>
                )}

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Badge variant="rose">{item.category}</Badge>
                      <h3 className="text-sm font-semibold text-[#292020] truncate mt-1">
                        {item.vendorName}
                      </h3>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(item.id);
                          setForm({
                            category: item.category,
                            vendorName: item.vendorName,
                            phone: item.phone === "N/A" ? "" : item.phone,
                            totalAmount: total ? String(total) : "",
                            advancePaid: item.advancePaid
                              ? String(item.advancePaid)
                              : "",
                            advanceDate: item.bookingDate || "",
                            notes: item.notes || "",
                            attachmentUrl: item.attachmentUrl || "",
                          });
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          if (!window.confirm(`Delete ${item.vendorName}?`))
                            return;
                          await fetch(`/api/vendors?id=${item.id}`, {
                            method: "DELETE",
                          });
                          loadRecords();
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-600" />
                      </Button>
                    </div>
                  </div>

                  {item.phone && item.phone !== "N/A" && (
                    <div className="flex items-center gap-3 text-xs">
                      <a
                        href={`tel:+91${item.phone}`}
                        className="inline-flex items-center gap-1 text-[#641E32] font-medium hover:underline"
                      >
                        <Phone className="w-3 h-3" />
                        {item.phone}
                      </a>
                      <a
                        href={`https://wa.me/91${item.phone}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                      >
                        <MessageCircle className="w-3 h-3" />
                        WhatsApp
                      </a>
                    </div>
                  )}

                  {item.notes && (
                    <p className="text-xs text-zinc-600 line-clamp-2">
                      {item.notes}
                    </p>
                  )}

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F5EDE2] text-[11px]">
                    <div>
                      <span className="text-zinc-400 block">Amount</span>
                      <span className="font-semibold">{fmt(total)}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 block">
                        Advance {item.bookingDate ? `(${item.bookingDate})` : ""}
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {fmt(item.advancePaid || 0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-400 block">Remaining</span>
                      <span className="font-semibold text-rose-700">
                        {fmt(remaining)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-size Photo Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewPhoto(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewPhoto}
            alt="Full receipt"
            className="max-h-[90vh] max-w-[92vw] object-contain rounded-lg"
          />
        </div>
      )}
    </div>
  );
}
