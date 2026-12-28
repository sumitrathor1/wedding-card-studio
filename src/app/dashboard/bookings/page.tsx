"use client";

import {
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  Filter,
  IndianRupee,
  Loader2,
  Maximize2,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BulkContactModal } from "@/components/bookings/BulkContactModal";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";
import { triggerBlobDownload } from "@/lib/bulk/parsers";
import { extractBillDetailsFromImage } from "@/lib/image/billOcr";
import { compressImageFile } from "@/lib/image/compressImage";
import {
  buildTelHref,
  buildWhatsAppHref,
  cleanPhoneDigits,
  type ExtraContactItem,
  parseExtraPhones,
} from "@/lib/validation/phone";

interface BookingPaymentItem {
  id: string;
  title: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNo?: string | null;
  notes?: string | null;
  createdAt?: string;
}

interface BookingRecord {
  id: string;
  bookingCode: string;
  vendorName: string;
  personName: string;
  businessName: string;
  phone: string;
  alternatePhone: string;
  extraPhones?: string;
  venue: string;
  category: string;
  quotedPrice: number;
  finalPrice: number;
  advancePaid: number;
  paymentMethod: string;
  paymentStatus: string;
  bookingDate: string;
  serviceDate: string;
  responsiblePerson: string;
  referenceNo: string;
  description: string;
  notes: string;
  status: string;
  attachmentUrl: string;
  eventId: string | null;
  event?: { id: string; name: string; category: string } | null;
  payments?: BookingPaymentItem[];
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

const BOOKING_STATUSES = [
  "Pending",
  "Contacted",
  "Booked",
  "Confirmed",
  "Completed",
  "Cancelled",
];

const PAYMENT_STATUSES = ["Pending", "Partial", "Paid"];
const PAYMENT_METHODS = ["UPI", "Cash", "Bank Transfer", "Card", "Cheque"];

const fmt = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

const nowLocalDateTimeInput = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatPaymentDateTime = (paymentDate?: string | null, createdAt?: string) => {
  const raw = paymentDate || createdAt || "";
  if (!raw) return "—";
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    if (raw.includes("T") || raw.includes(":")) {
      return parsed.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    return parsed.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  return raw;
};

export default function BookingsManagementPage() {
  const [records, setRecords] = useState<BookingRecord[]>([]);
  const [events, setEvents] = useState<
    Array<{ id: string; name: string; category: string }>
  >([]);
  const [loading, setLoading] = useState(true);

  // Search (debounced) & Filters
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    status: "All",
    category: "All",
    paymentStatus: "All",
    paymentMethod: "All",
    responsiblePerson: "",
    dateFrom: "",
    dateTo: "",
  });

  // Modals & Forms
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingItem, setViewingItem] = useState<BookingRecord | null>(null);
  const [fullViewImage, setFullViewImage] = useState<string | null>(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [paymentModalItem, setPaymentModalItem] =
    useState<BookingRecord | null>(null);
  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    paymentDate: nowLocalDateTimeInput(),
    paymentMethod: "UPI",
    referenceNo: "",
    notes: "",
  });

  // Multi-select
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Photo upload + OCR
  const [uploading, setUploading] = useState(false);
  const [ocrMsg, setOcrMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState({
    vendorName: "",
    personName: "",
    phone: "",
    alternatePhone: "",
    extraPhones: [] as ExtraContactItem[],
    category: "Venue & Garden",
    eventId: "",
    bookingDate: new Date().toISOString().slice(0, 10),
    serviceDate: "",
    venue: "",
    finalPrice: "",
    advancePaid: "",
    paymentMethod: "UPI",
    paymentStatus: "Pending",
    status: "Booked",
    responsiblePerson: "",
    referenceNo: "",
    description: "",
    notes: "",
    attachmentUrl: "",
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim().toLowerCase()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadData = async () => {
    try {
      const res = await fetch("/api/vendors");
      const data = await res.json();
      if (res.ok) {
        const list: BookingRecord[] = data.vendors || [];
        setRecords(list);
        setEvents(data.events || []);
        setViewingItem((prev) =>
          prev ? list.find((item) => item.id === prev.id) || prev : null
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/vendors")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!active || !ok) return;
        setRecords(d.vendors || []);
        setEvents(d.events || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Live Summary Metrics from DB records
  const summary = useMemo(() => {
    const totalAmount = records.reduce(
      (s, r) => s + (r.finalPrice || r.quotedPrice || 0),
      0
    );
    const advanceReceived = records.reduce((s, r) => s + (r.advancePaid || 0), 0);
    return {
      total: records.length,
      confirmed: records.filter(
        (r) => r.status === "Confirmed" || r.status === "Booked"
      ).length,
      pending: records.filter(
        (r) => r.status === "Pending" || r.status === "Contacted" || r.status === "Not Contacted"
      ).length,
      completed: records.filter((r) => r.status === "Completed").length,
      cancelled: records.filter((r) => r.status === "Cancelled").length,
      totalAmount,
      advanceReceived,
      remainingAmount: Math.max(0, totalAmount - advanceReceived),
    };
  }, [records]);

  const existingPhones = useMemo(
    () => new Set(records.map((r) => cleanPhoneDigits(r.phone)).filter(Boolean)),
    [records]
  );

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (filters.status !== "All" && r.status !== filters.status) return false;
      if (filters.category !== "All" && r.category !== filters.category)
        return false;
      if (
        filters.paymentStatus !== "All" &&
        r.paymentStatus !== filters.paymentStatus
      )
        return false;
      if (
        filters.paymentMethod !== "All" &&
        r.paymentMethod !== filters.paymentMethod
      )
        return false;
      if (
        filters.responsiblePerson.trim() &&
        !r.responsiblePerson
          .toLowerCase()
          .includes(filters.responsiblePerson.trim().toLowerCase())
      )
        return false;
      if (filters.dateFrom && r.bookingDate && r.bookingDate < filters.dateFrom)
        return false;
      if (filters.dateTo && r.bookingDate && r.bookingDate > filters.dateTo)
        return false;

      if (debouncedSearch) {
        const hay = [
          r.bookingCode,
          r.vendorName,
          r.personName,
          r.phone,
          r.alternatePhone,
          r.venue,
          r.referenceNo,
          r.category,
          r.event?.name || "",
          r.notes,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(debouncedSearch)) return false;
      }
      return true;
    });
  }, [records, filters, debouncedSearch]);

  const activeFilterCount =
    (filters.status !== "All" ? 1 : 0) +
    (filters.category !== "All" ? 1 : 0) +
    (filters.paymentStatus !== "All" ? 1 : 0) +
    (filters.paymentMethod !== "All" ? 1 : 0) +
    (filters.responsiblePerson.trim() ? 1 : 0) +
    (filters.dateFrom || filters.dateTo ? 1 : 0);

  const clearFilters = () => {
    setSearchInput("");
    setFilters({
      status: "All",
      category: "All",
      paymentStatus: "All",
      paymentMethod: "All",
      responsiblePerson: "",
      dateFrom: "",
      dateTo: "",
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setOcrMsg(null);
    setError(null);
    setForm({
      vendorName: "",
      personName: "",
      phone: "",
      alternatePhone: "",
      extraPhones: [],
      category: "Venue & Garden",
      eventId: "",
      bookingDate: new Date().toISOString().slice(0, 10),
      serviceDate: "",
      venue: "",
      finalPrice: "",
      advancePaid: "",
      paymentMethod: "UPI",
      paymentStatus: "Pending",
      status: "Booked",
      responsiblePerson: "",
      referenceNo: "",
      description: "",
      notes: "",
      attachmentUrl: "",
    });
  };

  const handlePhotoUploadAndOcr = async (file: File) => {
    setUploading(true);
    setOcrMsg("Compressing & uploading photo...");
    try {
      const fileToUpload = file.type.startsWith("image/")
        ? await compressImageFile(file)
        : file;
      const fd = new FormData();
      fd.append("file", fileToUpload);
      const upRes = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (upRes.ok && upData.url) {
        setForm((p) => ({ ...p, attachmentUrl: upData.url }));
      }
      setUploading(false);

      if (file.type.startsWith("image/")) {
        const extracted = await extractBillDetailsFromImage(file);
        setForm((p) => ({
          ...p,
          vendorName: p.vendorName || extracted.title,
          personName: p.personName || extracted.title,
          phone: p.phone || extracted.phone,
          finalPrice:
            p.finalPrice ||
            (extracted.totalAmount ? String(extracted.totalAmount) : ""),
          advancePaid:
            p.advancePaid ||
            (extracted.advancePaid ? String(extracted.advancePaid) : ""),
          bookingDate: extracted.advanceDate || p.bookingDate,
          notes: p.notes || extracted.details,
        }));
        setOcrMsg("Photo uploaded & details extracted! Review or edit below.");
      } else {
        setOcrMsg("Attachment uploaded.");
      }
    } catch {
      setUploading(false);
      setOcrMsg("Uploaded. Enter details manually below.");
    }
  };

  const handleSaveBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const total = Math.max(0, Number(form.finalPrice) || 0);
    const adv = Math.max(0, Number(form.advancePaid) || 0);
    if (adv > total && total > 0) {
      setError("Advance paid cannot be greater than Total Amount.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/vendors", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId ?? undefined,
          ...form,
          finalPrice: total,
          quotedPrice: total,
          advancePaid: adv,
          eventId: form.eventId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save booking.");
        return;
      }
      setShowForm(false);
      resetForm();
      notify(editingId ? "Booking updated." : "Booking created.");
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalItem) return;
    const amt = Number(paymentForm.amount) || 0;
    if (amt <= 0) return;

    const res = await fetch("/api/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "payment",
        vendorId: paymentModalItem.id,
        title: `Booking Payment — ${paymentModalItem.vendorName}`,
        amount: amt,
        paymentDate: paymentForm.paymentDate,
        paymentMethod: paymentForm.paymentMethod,
        referenceNo: paymentForm.referenceNo,
        notes: paymentForm.notes,
      }),
    });
    if (res.ok) {
      setPaymentModalItem(null);
      setPaymentForm({
        amount: "",
        paymentDate: nowLocalDateTimeInput(),
        paymentMethod: "UPI",
        referenceNo: "",
        notes: "",
      });
      notify(`Recorded payment of ${fmt(amt)}`);
      loadData();
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Booking ID",
      "Person",
      "Phone",
      "Title",
      "Category",
      "Booking Date",
      "Total",
      "Advance",
      "Remaining",
      "Payment Status",
      "Status",
    ];
    const rows = filtered.map((r) => {
      const total = r.finalPrice || r.quotedPrice || 0;
      const rem = Math.max(0, total - (r.advancePaid || 0));
      return [
        r.bookingCode || r.id.slice(-6),
        r.personName || r.vendorName,
        r.phone,
        r.vendorName,
        r.category,
        r.bookingDate,
        String(total),
        String(r.advancePaid || 0),
        String(rem),
        r.paymentStatus,
        r.status,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
    });
    triggerBlobDownload(
      new Blob(["\uFEFF" + [header.join(","), ...rows].join("\n")], {
        type: "text/csv;charset=utf-8;",
      }),
      "mohit-divya-bookings.csv"
    );
  };

  const formRemaining = Math.max(
    0,
    (Number(form.finalPrice) || 0) - (Number(form.advancePaid) || 0)
  );

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Booking &amp; Contact Management
          </h1>
          <p className="text-xs text-[#292020]/70">
            Track wedding bookings, bulk contacts, advance payments &amp; quick
            Call / WhatsApp actions
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowBulkModal(true)}
          >
            <Users className="w-3.5 h-3.5" />
            Bulk Add Contacts
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              resetForm();
              setShowForm((s) => !s);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Booking
          </Button>
        </div>
      </div>

      {/* 2.1 Live Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {[
          { label: "Total Bookings", val: summary.total, cls: "text-[#292020]" },
          { label: "Confirmed", val: summary.confirmed, cls: "text-emerald-700" },
          { label: "Pending", val: summary.pending, cls: "text-amber-700" },
          { label: "Completed", val: summary.completed, cls: "text-blue-700" },
          { label: "Cancelled", val: summary.cancelled, cls: "text-red-700" },
          {
            label: "Total Amount",
            val: fmt(summary.totalAmount),
            cls: "text-[#292020]",
          },
          {
            label: "Advance Received",
            val: fmt(summary.advanceReceived),
            cls: "text-emerald-700",
          },
          {
            label: "Remaining",
            val: fmt(summary.remainingAmount),
            cls: "text-rose-700",
          },
        ].map((c) => (
          <div
            key={c.label}
            className="rounded-xl bg-white border border-[#D6B879]/35 p-3 shadow-2xs"
          >
            <p className="text-[10px] text-zinc-500 truncate">{c.label}</p>
            <p className={`text-sm font-semibold mt-0.5 truncate ${c.cls}`}>
              {c.val}
            </p>
          </div>
        ))}
      </div>

      {/* 2.5 Add / Edit Booking Form */}
      {showForm && (
        <form
          onSubmit={handleSaveBooking}
          className="rounded-2xl bg-white border border-[#D6B879]/40 p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#641E32]">
              {editingId ? "Edit Booking" : "New Booking Entry"}
            </h2>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
            >
              Close
            </Button>
          </div>

          {/* Photo Upload + OCR */}
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handlePhotoUploadAndOcr(f);
              e.target.value = "";
            }}
          />
          <div
            onClick={() => photoInputRef.current?.click()}
            className="rounded-xl border-2 border-dashed border-[#D6B879] bg-[#FFF9F0] p-3.5 flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              {uploading ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#641E32]" />
              ) : (
                <Camera className="w-5 h-5 text-[#641E32]" />
              )}
              <div>
                <p className="text-xs font-semibold text-[#641E32]">
                  Upload Bill / Visiting Card Photo (Auto-Reads Details)
                </p>
                <p className="text-[11px] text-zinc-500">
                  Supports PNG, JPG, WEBP, PDF
                </p>
              </div>
            </div>
            {form.attachmentUrl && (
              <Badge variant="emerald">Attachment Ready</Badge>
            )}
          </div>

          {ocrMsg && (
            <p className="text-xs text-emerald-700 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {ocrMsg}
            </p>
          )}
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              required
              placeholder="Booking Title / Vendor Name *"
              value={form.vendorName}
              onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
            />
            <Input
              placeholder="Person / Customer Name"
              value={form.personName}
              onChange={(e) => setForm({ ...form, personName: e.target.value })}
            />
            <Input
              required
              placeholder="Primary Phone Number *"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              placeholder="Alternate Phone Number"
              value={form.alternatePhone}
              onChange={(e) =>
                setForm({ ...form, alternatePhone: e.target.value })
              }
            />
            <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-[#D6B879]/30 bg-[#FFF9F0]/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#451526]">
                  Additional Phone Numbers ({form.extraPhones.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      extraPhones: [...form.extraPhones, { label: "", phone: "" }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#641E32] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#451526]"
                >
                  <Plus className="w-3 h-3" /> Add Number
                </button>
              </div>
              {form.extraPhones.length > 0 && (
                <div className="mt-2 space-y-2">
                  {form.extraPhones.map((item, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row gap-2">
                      <Input
                        placeholder="Label (e.g., Manager, Driver)"
                        value={item.label}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            extraPhones: form.extraPhones.map((row, i) =>
                              i === idx ? { ...row, label: e.target.value } : row
                            ),
                          })
                        }
                        className="sm:w-44"
                      />
                      <Input
                        type="tel"
                        placeholder="10-digit mobile number"
                        value={item.phone}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            extraPhones: form.extraPhones.map((row, i) =>
                              i === idx ? { ...row, phone: e.target.value } : row
                            ),
                          })
                        }
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            extraPhones: form.extraPhones.filter((_, i) => i !== idx),
                          })
                        }
                        className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-rose-600 hover:bg-rose-50"
                        title="Remove number"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {BOOKING_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={form.eventId}
              onChange={(e) => setForm({ ...form, eventId: e.target.value })}
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              <option value="">Link Event (Optional)</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
            <div>
              <label className="text-[10px] text-zinc-500 block">
                Booking Date
              </label>
              <Input
                type="date"
                value={form.bookingDate}
                onChange={(e) =>
                  setForm({ ...form, bookingDate: e.target.value })
                }
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-500 block">
                Event / Service Date
              </label>
              <Input
                type="date"
                value={form.serviceDate}
                onChange={(e) =>
                  setForm({ ...form, serviceDate: e.target.value })
                }
              />
            </div>
            <Input
              placeholder="Venue / Location"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
            />
            <Input
              type="number"
              min={0}
              placeholder="Total Amount (₹)"
              value={form.finalPrice}
              onChange={(e) => setForm({ ...form, finalPrice: e.target.value })}
            />
            <Input
              type="number"
              min={0}
              placeholder="Advance Paid (₹)"
              value={form.advancePaid}
              onChange={(e) =>
                setForm({ ...form, advancePaid: e.target.value })
              }
            />
            <select
              value={form.paymentMethod}
              onChange={(e) =>
                setForm({ ...form, paymentMethod: e.target.value })
              }
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {BOOKING_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <Input
              placeholder="Responsible Person"
              value={form.responsiblePerson}
              onChange={(e) =>
                setForm({ ...form, responsiblePerson: e.target.value })
              }
            />
            <Input
              placeholder="Reference Number"
              value={form.referenceNo}
              onChange={(e) =>
                setForm({ ...form, referenceNo: e.target.value })
              }
            />
          </div>

          <div className="flex items-center justify-between text-xs font-semibold text-[#641E32]">
            <span>Description &amp; Notes</span>
            <span>Auto-Calculated Remaining: {fmt(formRemaining)}</span>
          </div>
          <Textarea
            rows={2}
            placeholder="Details, contract terms, or notes..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />

          <Button type="submit" variant="primary" disabled={saving}>
            {saving
              ? "Saving..."
              : editingId
              ? "Update Booking"
              : "Save Booking"}
          </Button>
        </form>
      )}

      {/* 2.2 Global Search & 2.3 Advanced Filters */}
      <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, phone, booking ID, venue, reference..."
              className="pl-9"
            />
          </div>
          <Button
            variant={showFilters ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowFilters((s) => !s)}
          >
            <Filter className="w-3.5 h-3.5" />
            Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}
          </Button>
          {(activeFilterCount > 0 || searchInput) && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear All
            </Button>
          )}
          <span className="text-xs text-zinc-500 ml-auto">
            {filtered.length} result(s)
          </span>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-2 border-t border-zinc-100">
            <select
              value={filters.status}
              onChange={(e) =>
                setFilters({ ...filters, status: e.target.value })
              }
              className="h-8 rounded-lg border border-zinc-200 px-2 text-xs bg-white"
            >
              <option value="All">All Statuses</option>
              {BOOKING_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select
              value={filters.category}
              onChange={(e) =>
                setFilters({ ...filters, category: e.target.value })
              }
              className="h-8 rounded-lg border border-zinc-200 px-2 text-xs bg-white"
            >
              <option value="All">All Categories</option>
              {BOOKING_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={filters.paymentStatus}
              onChange={(e) =>
                setFilters({ ...filters, paymentStatus: e.target.value })
              }
              className="h-8 rounded-lg border border-zinc-200 px-2 text-xs bg-white"
            >
              <option value="All">Payment Status</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select
              value={filters.paymentMethod}
              onChange={(e) =>
                setFilters({ ...filters, paymentMethod: e.target.value })
              }
              className="h-8 rounded-lg border border-zinc-200 px-2 text-xs bg-white"
            >
              <option value="All">Payment Method</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <Input
              placeholder="Responsible Person"
              value={filters.responsiblePerson}
              onChange={(e) =>
                setFilters({ ...filters, responsiblePerson: e.target.value })
              }
              className="h-8 text-xs"
            />
            <Input
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters({ ...filters, dateFrom: e.target.value })
              }
              className="h-8 text-xs"
            />
            <Input
              type="date"
              value={filters.dateTo}
              onChange={(e) =>
                setFilters({ ...filters, dateTo: e.target.value })
              }
              className="h-8 text-xs"
            />
          </div>
        )}
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="rounded-xl bg-[#451526] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>{selectedIds.size} booking(s) selected</span>
          <div className="flex flex-wrap gap-2">
            <select
              onChange={async (e) => {
                if (!e.target.value) return;
                await fetch("/api/vendors", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    bulkIds: Array.from(selectedIds),
                    status: e.target.value,
                  }),
                });
                setSelectedIds(new Set());
                loadData();
              }}
              className="h-7 rounded bg-white text-zinc-900 px-2 text-xs"
              defaultValue=""
            >
              <option value="" disabled>
                Bulk Update Status...
              </option>
              {BOOKING_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                if (
                  !window.confirm(
                    `Delete ${selectedIds.size} selected booking(s)?`
                  )
                )
                  return;
                await fetch(
                  `/api/vendors?bulkIds=${Array.from(selectedIds).join(",")}`,
                  { method: "DELETE" }
                );
                setSelectedIds(new Set());
                loadData();
              }}
            >
              Bulk Delete
            </Button>
          </div>
        </div>
      )}

      {/* 2.4 Desktop Table */}
      <div className="hidden md:block rounded-2xl bg-white border border-[#D6B879]/35 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F5EDE2] text-[#641E32]">
              <tr>
                <th className="p-2.5 w-8">
                  <input
                    type="checkbox"
                    checked={
                      filtered.length > 0 &&
                      selectedIds.size === filtered.length
                    }
                    onChange={(e) =>
                      setSelectedIds(
                        e.target.checked
                          ? new Set(filtered.map((r) => r.id))
                          : new Set()
                      )
                    }
                  />
                </th>
                <th className="p-2.5 text-left">ID / Date</th>
                <th className="p-2.5 text-left">Person / Booking</th>
                <th className="p-2.5 text-left">Phone &amp; Contact</th>
                <th className="p-2.5 text-left">Category / Event</th>
                <th className="p-2.5 text-right">Total</th>
                <th className="p-2.5 text-right">Advance</th>
                <th className="p-2.5 text-right">Remaining</th>
                <th className="p-2.5 text-left">Status</th>
                <th className="p-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="p-6 text-center text-zinc-400">
                    Loading bookings...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-zinc-500">
                    No bookings match your search or filters.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const total = r.finalPrice || r.quotedPrice || 0;
                  const rem = Math.max(0, total - (r.advancePaid || 0));
                  const waHref = buildWhatsAppHref(r.phone);
                  return (
                    <tr key={r.id} className="hover:bg-[#FFF9F0]">
                      <td className="p-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(r.id)}
                          onChange={() =>
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(r.id)) next.delete(r.id);
                              else next.add(r.id);
                              return next;
                            })
                          }
                        />
                      </td>
                      <td className="p-2.5">
                        <span className="font-mono text-[11px] text-zinc-600">
                          {r.bookingCode || r.id.slice(-6)}
                        </span>
                        <p className="text-[10px] text-zinc-400">
                          {r.bookingDate}
                        </p>
                      </td>
                      <td className="p-2.5">
                        <p className="font-semibold text-[#292020]">
                          {r.vendorName}
                        </p>
                        {r.personName && r.personName !== r.vendorName && (
                          <p className="text-[11px] text-zinc-500">
                            {r.personName}
                          </p>
                        )}
                      </td>
                      <td className="p-2.5">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={buildTelHref(r.phone)}
                            onClick={(e) => {
                              if (
                                !window.confirm(
                                  `Call ${r.personName || r.vendorName} (${r.phone})?`
                                )
                              )
                                e.preventDefault();
                            }}
                            className="inline-flex items-center gap-1 text-[#641E32] font-medium hover:underline"
                          >
                            <Phone className="w-3 h-3" />
                            {r.phone}
                          </a>
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200"
                              title="Open WhatsApp"
                            >
                              <MessageCircle className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(r.phone);
                              notify("Phone copied!");
                            }}
                            className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
                            title="Copy phone"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="p-2.5">
                        <Badge variant="neutral">{r.category}</Badge>
                        {r.event?.name && (
                          <p className="text-[10px] text-zinc-500 mt-0.5">
                            {r.event.name}
                          </p>
                        )}
                      </td>
                      <td className="p-2.5 text-right font-medium">
                        {fmt(total)}
                      </td>
                      <td className="p-2.5 text-right font-medium text-emerald-700">
                        {fmt(r.advancePaid || 0)}
                      </td>
                      <td className="p-2.5 text-right font-semibold text-rose-700">
                        {fmt(rem)}
                      </td>
                      <td className="p-2.5 space-y-1">
                        <Badge
                          variant={
                            r.paymentStatus === "Paid"
                              ? "emerald"
                              : r.paymentStatus === "Partial"
                              ? "amber"
                              : "neutral"
                          }
                        >
                          {r.paymentStatus}
                        </Badge>
                        <p className="text-[10px] text-zinc-500">{r.status}</p>
                      </td>
                      <td className="p-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            title="View Details"
                            onClick={() => setViewingItem(r)}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Add Payment"
                            onClick={() => setPaymentModalItem(r)}
                          >
                            <IndianRupee className="w-3.5 h-3.5 text-emerald-700" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Edit"
                            onClick={() => {
                              setEditingId(r.id);
                              setForm({
                                vendorName: r.vendorName,
                                personName: r.personName,
                                phone: r.phone,
                                alternatePhone: r.alternatePhone,
                                extraPhones: parseExtraPhones(r.extraPhones),
                                category: r.category,
                                eventId: r.eventId || "",
                                bookingDate: r.bookingDate,
                                serviceDate: r.serviceDate,
                                venue: r.venue,
                                finalPrice: String(total),
                                advancePaid: String(r.advancePaid || 0),
                                paymentMethod: r.paymentMethod || "UPI",
                                paymentStatus: r.paymentStatus || "Pending",
                                status: r.status || "Booked",
                                responsiblePerson: r.responsiblePerson || "",
                                referenceNo: r.referenceNo || "",
                                description: r.description || "",
                                notes: r.notes || "",
                                attachmentUrl: r.attachmentUrl || "",
                              });
                              setShowForm(true);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Delete"
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `Delete booking "${r.vendorName}"?`
                                )
                              )
                                return;
                              await fetch(`/api/vendors?id=${r.id}`, {
                                method: "DELETE",
                              });
                              loadData();
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2.4 Mobile Responsive Booking Cards */}
      <div className="md:hidden space-y-3">
        {filtered.map((r) => {
          const total = r.finalPrice || r.quotedPrice || 0;
          const rem = Math.max(0, total - (r.advancePaid || 0));
          const waHref = buildWhatsAppHref(r.phone);
          return (
            <div
              key={r.id}
              className="rounded-2xl bg-white border border-[#D6B879]/35 p-4 space-y-3 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge variant="rose">{r.category}</Badge>
                    <Badge
                      variant={
                        r.paymentStatus === "Paid" ? "emerald" : "amber"
                      }
                    >
                      {r.paymentStatus}
                    </Badge>
                    <span className="text-[10px] font-mono text-zinc-400">
                      {r.bookingCode || r.id.slice(-6)}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#292020] mt-1">
                    {r.vendorName}
                  </h3>
                  {r.personName && r.personName !== r.vendorName && (
                    <p className="text-xs text-zinc-500">{r.personName}</p>
                  )}
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setViewingItem(r)}
                >
                  <Eye className="w-4 h-4" />
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-2 py-2 border-y border-[#F5EDE2] text-xs">
                <div>
                  <span className="text-[10px] text-zinc-400 block">Total</span>
                  <span className="font-semibold">{fmt(total)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-400 block">
                    Advance
                  </span>
                  <span className="font-semibold text-emerald-700">
                    {fmt(r.advancePaid || 0)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-400 block">
                    Remaining
                  </span>
                  <span className="font-semibold text-rose-700">
                    {fmt(rem)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={buildTelHref(r.phone)}
                  className="flex-1 inline-flex items-center justify-center gap-1 h-9 rounded-xl bg-[#641E32] text-white text-xs font-medium"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call
                </a>
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1 h-9 rounded-xl bg-emerald-600 text-white text-xs font-medium"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPaymentModalItem(r)}
                >
                  + Pay
                </Button>
                <Button
                  size="icon"
                  variant="danger"
                  onClick={async () => {
                    if (!window.confirm(`Delete ${r.vendorName}?`)) return;
                    await fetch(`/api/vendors?id=${r.id}`, {
                      method: "DELETE",
                    });
                    loadData();
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bulk Contact Entry Modal */}
      {showBulkModal && (
        <BulkContactModal
          existingPhones={existingPhones}
          categories={BOOKING_CATEGORIES}
          events={events}
          onClose={() => setShowBulkModal(false)}
          onSaved={loadData}
        />
      )}

      {/* View Details Modal */}
      {viewingItem && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setViewingItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-3 shadow-2xl"
          >
            <div className="flex justify-between items-start">
              <div>
                <Badge variant="rose">{viewingItem.category}</Badge>
                <h3 className="font-luxury text-xl font-semibold text-[#641E32] mt-1">
                  {viewingItem.vendorName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                className="p-1.5 rounded-full bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs space-y-1.5 text-zinc-700">
              <p>
                <strong>Booking ID:</strong> {viewingItem.bookingCode || viewingItem.id}
              </p>
              <p>
                <strong>Person:</strong> {viewingItem.personName || "—"}
              </p>
              <p>
                <strong>Phone:</strong> {viewingItem.phone}
              </p>
              <p>
                <strong>Venue:</strong> {viewingItem.venue || "—"}
              </p>
              <p>
                <strong>Booking Date:</strong> {viewingItem.bookingDate || "—"}
              </p>
              <p>
                <strong>Notes:</strong> {viewingItem.notes || "—"}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-[#FFF9F0]/60 p-3 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#641E32]">
                Contact Numbers
              </p>
              {[
                ...(viewingItem.phone ? [{ label: "Primary", phone: viewingItem.phone }] : []),
                ...(viewingItem.alternatePhone ? [{ label: "Alternate", phone: viewingItem.alternatePhone }] : []),
                ...parseExtraPhones(viewingItem.extraPhones),
              ].map((c, idx) => {
                const tel = buildTelHref(c.phone);
                const wa = buildWhatsAppHref(c.phone);
                return (
                  <div key={idx} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs border border-zinc-100">
                    <div>
                      <span className="font-semibold text-[#451526]">{c.label || `Contact ${idx + 1}`}: </span>
                      <span className="font-mono text-zinc-800">{c.phone}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {tel && (
                        <a href={tel} className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700">
                          <Phone className="w-3 h-3" /> Call
                        </a>
                      )}
                      {wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                          <MessageCircle className="w-3 h-3" /> WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Payment & Installment History */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#641E32]">
                  Installments &amp; Payment History
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentForm({
                      amount: "",
                      paymentDate: nowLocalDateTimeInput(),
                      paymentMethod: "UPI",
                      referenceNo: "",
                      notes: "",
                    });
                    setPaymentModalItem(viewingItem);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#641E32] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#451526]"
                >
                  <Plus className="w-3 h-3" /> Add Installment
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg bg-white p-2 border border-zinc-100">
                  <span className="block text-[10px] text-zinc-500">Total</span>
                  <strong className="text-[#292020]">
                    {fmt(viewingItem.finalPrice || viewingItem.quotedPrice || 0)}
                  </strong>
                </div>
                <div className="rounded-lg bg-emerald-50 p-2 border border-emerald-100">
                  <span className="block text-[10px] text-emerald-700">Paid</span>
                  <strong className="text-emerald-800">{fmt(viewingItem.advancePaid || 0)}</strong>
                </div>
                <div className="rounded-lg bg-rose-50 p-2 border border-rose-100">
                  <span className="block text-[10px] text-rose-700">Remaining</span>
                  <strong className="text-rose-800">
                    {fmt(
                      Math.max(
                        0,
                        (viewingItem.finalPrice || viewingItem.quotedPrice || 0) -
                          (viewingItem.advancePaid || 0)
                      )
                    )}
                  </strong>
                </div>
              </div>
              {viewingItem.payments && viewingItem.payments.length > 0 ? (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {viewingItem.payments.map((p, idx) => (
                    <div
                      key={p.id || idx}
                      className="flex items-start justify-between gap-2 rounded-lg bg-white px-2.5 py-2 text-xs border border-zinc-100"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-emerald-700">
                          {fmt(p.amount)} <span className="font-normal text-zinc-500">• {p.paymentMethod}</span>
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {formatPaymentDateTime(p.paymentDate, p.createdAt)}
                          {p.referenceNo ? ` • Ref: ${p.referenceNo}` : ""}
                        </p>
                        {p.notes && <p className="text-[11px] text-zinc-600 mt-0.5">{p.notes}</p>}
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Paid
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500 text-center py-2">
                  {(viewingItem.advancePaid || 0) > 0
                    ? `Initial advance of ${fmt(viewingItem.advancePaid)} recorded. Click "+ Add Installment" to log another payment with date & time.`
                    : "No installments recorded yet."}
                </p>
              )}
            </div>

            {viewingItem.attachmentUrl && (
              viewingItem.attachmentUrl.toLowerCase().endsWith(".pdf") ? (
                <a
                  href={viewingItem.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D6B879]/50 bg-[#FFF9F0] px-4 py-2.5 text-xs font-semibold text-[#451526]"
                >
                  Open / Download PDF Attachment
                </a>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setFullViewImage(viewingItem.attachmentUrl)}
                    className="group relative block w-full overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 cursor-zoom-in"
                    title="Click to open Full View"
                  >
                    <img
                      src={viewingItem.attachmentUrl}
                      alt="Attachment"
                      className="max-h-60 w-full object-contain transition group-hover:opacity-95"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white shadow">
                      <Maximize2 className="w-3 h-3" /> Full View
                    </span>
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFullViewImage(viewingItem.attachmentUrl)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6B879]/50 bg-[#FFF9F0] px-3 py-1.5 text-xs font-semibold text-[#451526]"
                    >
                      <Maximize2 className="w-3.5 h-3.5" /> Open Full View
                    </button>
                    <a
                      href={viewingItem.attachmentUrl}
                      download
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </a>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Full-Screen Image Lightbox */}
      {fullViewImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-xs flex flex-col items-center justify-center p-3 sm:p-6"
          onClick={() => setFullViewImage(null)}
        >
          <div
            className="w-full max-w-5xl flex items-center justify-between gap-2 pb-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs sm:text-sm font-medium text-white/80 truncate">
              Attachment Full View
            </span>
            <div className="flex items-center gap-2">
              <a
                href={fullViewImage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <ExternalLink className="w-3.5 h-3.5" /> New Tab
              </a>
              <a
                href={fullViewImage}
                download
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Download className="w-3.5 h-3.5" /> Download
              </a>
              <button
                type="button"
                onClick={() => setFullViewImage(null)}
                className="rounded-lg bg-white/15 hover:bg-white/25 p-1.5 text-white"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div
            className="flex-1 w-full max-w-5xl flex items-center justify-center overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={fullViewImage}
              alt="Full View Attachment"
              className="max-h-[84dvh] max-w-full rounded-xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Add Payment Modal */}
      {paymentModalItem && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setPaymentModalItem(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleRecordPayment}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-[#641E32]">
              Add Installment / Payment — {paymentModalItem.vendorName}
            </h3>
            <div className="rounded-xl bg-[#FFF9F0] border border-[#D6B879]/40 px-3 py-2 text-xs flex flex-wrap justify-between gap-2">
              <span>
                Total: <strong>{fmt(paymentModalItem.finalPrice || paymentModalItem.quotedPrice || 0)}</strong>
              </span>
              <span className="text-emerald-700">
                Paid: <strong>{fmt(paymentModalItem.advancePaid || 0)}</strong>
              </span>
              <span className="text-rose-700">
                Remaining:{" "}
                <strong>
                  {fmt(
                    Math.max(
                      0,
                      (paymentModalItem.finalPrice || paymentModalItem.quotedPrice || 0) -
                        (paymentModalItem.advancePaid || 0)
                    )
                  )}
                </strong>
              </span>
            </div>
            <Input
              required
              type="number"
              min={1}
              placeholder="Installment Amount (₹) *"
              value={paymentForm.amount}
              onChange={(e) =>
                setPaymentForm({ ...paymentForm, amount: e.target.value })
              }
            />
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Payment Date &amp; Time
              </label>
              <Input
                type="datetime-local"
                value={paymentForm.paymentDate}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, paymentDate: e.target.value })
                }
              />
            </div>
            <select
              value={paymentForm.paymentMethod}
              onChange={(e) =>
                setPaymentForm({
                  ...paymentForm,
                  paymentMethod: e.target.value,
                })
              }
              className="h-9 w-full rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <Input
              placeholder="UTR / Reference Number"
              value={paymentForm.referenceNo}
              onChange={(e) =>
                setPaymentForm({ ...paymentForm, referenceNo: e.target.value })
              }
            />
            <Input
              placeholder="Notes (e.g., 2nd installment, Cash given to manager)"
              value={paymentForm.notes}
              onChange={(e) =>
                setPaymentForm({ ...paymentForm, notes: e.target.value })
              }
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPaymentModalItem(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save Payment
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
