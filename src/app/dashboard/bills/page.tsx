"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  Image as ImageIcon,
  IndianRupee,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  buildTelHref,
  buildWhatsAppHref,
  type ExtraContactItem,
  parseExtraPhones,
} from "@/lib/validation/phone";
import { parseCsvFile, parseExcelFile, triggerBlobDownload } from "@/lib/bulk/parsers";
import { compressImageFile } from "@/lib/image/compressImage";

interface PaymentRecord {
  id: string;
  vendorId?: string | null;
  billId?: string | null;
  title: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNo?: string | null;
  notes?: string | null;
  createdAt?: string;
}

interface VendorSummary {
  id: string;
  name: string;
  businessName?: string | null;
  phone: string;
  bookingCode?: string | null;
  personName?: string | null;
  serviceCategory?: string | null;
}

interface EventSummary {
  id: string;
  name: string;
  category?: string | null;
  date?: string | null;
}

interface BillRecord {
  id: string;
  title: string;
  vendorId?: string | null;
  vendorName?: string | null;
  vendorPhone?: string | null;
  extraPhones?: string | null;
  personName?: string | null;
  bookingRef?: string | null;
  eventId?: string | null;
  billNumber?: string | null;
  amount: number;
  taxAmount: number;
  discount: number;
  finalAmount: number;
  amountPaid: number;
  billDate?: string | null;
  dueDate?: string | null;
  paymentMethod?: string | null;
  paymentStatus: string;
  description?: string | null;
  fileUrl?: string | null;
  pdfUrl?: string | null;
  notes?: string | null;
  vendor?: VendorSummary | null;
  event?: EventSummary | null;
  payments: PaymentRecord[];
}

interface BillFormState {
  title: string;
  billNumber: string;
  vendorId: string;
  vendorName: string;
  vendorPhone: string;
  extraPhones: ExtraContactItem[];
  personName: string;
  bookingRef: string;
  eventId: string;
  billDate: string;
  dueDate: string;
  amount: string;
  taxAmount: string;
  discount: string;
  amountPaid: string;
  paymentMethod: string;
  description: string;
  fileUrl: string;
  pdfUrl: string;
  notes: string;
}

interface PaymentFormState {
  amount: string;
  paymentDate: string;
  paymentMethod: string;
  referenceNo: string;
  notes: string;
}

const PAYMENT_METHODS = ["UPI", "Cash", "Bank Transfer", "Cheque", "Card", "Online"];

const emptyBillForm = (): BillFormState => ({
  title: "",
  billNumber: "",
  vendorId: "",
  vendorName: "",
  vendorPhone: "",
  extraPhones: [],
  personName: "",
  bookingRef: "",
  eventId: "",
  billDate: new Date().toISOString().slice(0, 10),
  dueDate: "",
  amount: "",
  taxAmount: "0",
  discount: "0",
  amountPaid: "0",
  paymentMethod: "UPI",
  description: "",
  fileUrl: "",
  pdfUrl: "",
  notes: "",
});

const emptyPaymentForm = (remaining: number): PaymentFormState => ({
  amount: remaining > 0 ? String(remaining) : "",
  paymentDate: new Date().toISOString().slice(0, 10),
  paymentMethod: "UPI",
  referenceNo: "",
  notes: "",
});

function formatINR(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function computeEffectiveStatus(bill: BillRecord): "Paid" | "Partially Paid" | "Overdue" | "Unpaid" {
  const finalAmt = Math.max(0, Number(bill.finalAmount || bill.amount || 0));
  const paid = Math.max(0, Number(bill.amountPaid || 0));
  const remaining = Math.max(0, finalAmt - paid);

  if (finalAmt > 0 && remaining <= 0.01) return "Paid";
  if (bill.dueDate) {
    const due = new Date(bill.dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!Number.isNaN(due.getTime()) && due < today && remaining > 0.01) {
      return "Overdue";
    }
  }
  if (paid > 0 && remaining > 0.01) return "Partially Paid";
  return "Unpaid";
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "Paid":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Partially Paid":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Overdue":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-stone-100 text-stone-700 border-stone-200";
  }
}

export default function BillsManagementPage() {
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [vendors, setVendors] = useState<VendorSummary[]>([]);
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Search & Filters
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [vendorFilter, setVendorFilter] = useState<string>("All");
  const [eventFilter, setEventFilter] = useState<string>("All");
  const [bookingFilter, setBookingFilter] = useState<string>("All");
  const [methodFilter, setMethodFilter] = useState<string>("All");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [minAmount, setMinAmount] = useState<string>("");
  const [maxAmount, setMaxAmount] = useState<string>("");

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<BillRecord | null>(null);
  const [billForm, setBillForm] = useState<BillFormState>(emptyBillForm);
  const [savingBill, setSavingBill] = useState(false);
  const [uploadingFile, setUploadingFile] = useState<"image" | "pdf" | null>(null);

  const [viewBill, setViewBill] = useState<BillRecord | null>(null);
  const [paymentBill, setPaymentBill] = useState<BillRecord | null>(null);
  const [paymentForm, setPaymentForm] = useState<PaymentFormState>(() => emptyPaymentForm(0));
  const [savingPayment, setSavingPayment] = useState(false);

  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkPreviewRows, setBulkPreviewRows] = useState<
    Array<{
      title: string;
      billNumber: string;
      vendorName: string;
      vendorPhone: string;
      bookingRef: string;
      amount: number;
      taxAmount: number;
      discount: number;
      amountPaid: number;
      billDate: string;
      dueDate: string;
      paymentMethod: string;
      description: string;
    }>
  >([]);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const bulkFileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const fetchFinanceData = useCallback(async (withSpinner = false) => {
    if (withSpinner) setLoading(true);
    try {
      const res = await fetch("/api/finance", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load bills");
      }
      const data = await res.json();
      setBills(Array.isArray(data.bills) ? data.bills : []);
      setVendors(Array.isArray(data.vendors) ? data.vendors : []);
      setEvents(Array.isArray(data.events) ? data.events : []);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Failed to load bills");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchFinanceData(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchFinanceData]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim().toLowerCase()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Distinct booking references for filter dropdown
  const bookingOptions = useMemo(() => {
    const set = new Set<string>();
    bills.forEach((b) => {
      if (b.bookingRef?.trim()) set.add(b.bookingRef.trim());
    });
    vendors.forEach((v) => {
      if (v.bookingCode?.trim()) set.add(v.bookingCode.trim());
    });
    return Array.from(set).sort();
  }, [bills, vendors]);

  // Live KPI Summary from real database records
  const kpi = useMemo(() => {
    let totalAmount = 0;
    let paidAmount = 0;
    let pendingAmount = 0;
    let overdueCount = 0;
    let partialCount = 0;

    for (const b of bills) {
      const finalAmt = Math.max(0, Number(b.finalAmount || b.amount || 0));
      const paid = Math.max(0, Number(b.amountPaid || 0));
      const rem = Math.max(0, finalAmt - paid);
      totalAmount += finalAmt;
      paidAmount += paid;
      pendingAmount += rem;

      const st = computeEffectiveStatus(b);
      if (st === "Overdue") overdueCount += 1;
      if (st === "Partially Paid") partialCount += 1;
    }

    return {
      totalBills: bills.length,
      totalAmount,
      paidAmount,
      pendingAmount,
      overdueCount,
      partialCount,
    };
  }, [bills]);

  // Filtered Bills
  const filteredBills = useMemo(() => {
    return bills.filter((bill) => {
      const effectiveStatus = computeEffectiveStatus(bill);
      if (statusFilter !== "All" && effectiveStatus !== statusFilter) return false;
      if (vendorFilter !== "All") {
        const vName = bill.vendor?.businessName || bill.vendor?.name || bill.vendorName || "";
        if (bill.vendorId !== vendorFilter && vName !== vendorFilter) return false;
      }
      if (eventFilter !== "All" && bill.eventId !== eventFilter) return false;
      if (bookingFilter !== "All" && (bill.bookingRef || "") !== bookingFilter) return false;
      if (methodFilter !== "All" && (bill.paymentMethod || "") !== methodFilter) return false;

      if (dateFrom) {
        const bDate = bill.billDate ? bill.billDate.slice(0, 10) : "";
        if (!bDate || bDate < dateFrom) return false;
      }
      if (dateTo) {
        const bDate = bill.billDate ? bill.billDate.slice(0, 10) : "";
        if (!bDate || bDate > dateTo) return false;
      }

      const finalAmt = Number(bill.finalAmount || bill.amount || 0);
      if (minAmount !== "" && finalAmt < Number(minAmount)) return false;
      if (maxAmount !== "" && finalAmt > Number(maxAmount)) return false;

      if (debouncedSearch) {
        const haystack = [
          bill.billNumber,
          bill.title,
          bill.vendorName,
          bill.vendor?.name,
          bill.vendor?.businessName,
          bill.vendorPhone,
          bill.vendor?.phone,
          bill.personName,
          bill.bookingRef,
          bill.event?.name,
          bill.description,
          ...(bill.payments || []).map((p) => p.referenceNo || ""),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(debouncedSearch)) return false;
      }

      return true;
    });
  }, [
    bills,
    statusFilter,
    vendorFilter,
    eventFilter,
    bookingFilter,
    methodFilter,
    dateFrom,
    dateTo,
    minAmount,
    maxAmount,
    debouncedSearch,
  ]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (statusFilter !== "All") count++;
    if (vendorFilter !== "All") count++;
    if (eventFilter !== "All") count++;
    if (bookingFilter !== "All") count++;
    if (methodFilter !== "All") count++;
    if (dateFrom) count++;
    if (dateTo) count++;
    if (minAmount !== "") count++;
    if (maxAmount !== "") count++;
    return count;
  }, [statusFilter, vendorFilter, eventFilter, bookingFilter, methodFilter, dateFrom, dateTo, minAmount, maxAmount]);

  const clearAllFilters = () => {
    setSearchInput("");
    setStatusFilter("All");
    setVendorFilter("All");
    setEventFilter("All");
    setBookingFilter("All");
    setMethodFilter("All");
    setDateFrom("");
    setDateTo("");
    setMinAmount("");
    setMaxAmount("");
  };

  // Live form calculations
  const formCalculations = useMemo(() => {
    const base = Math.max(0, Number(billForm.amount || 0));
    const tax = Math.max(0, Number(billForm.taxAmount || 0));
    const disc = Math.max(0, Number(billForm.discount || 0));
    const finalAmt = Math.max(0, base + tax - disc);
    const paid = Math.max(0, Number(billForm.amountPaid || 0));
    const remaining = Math.max(0, finalAmt - paid);
    return { base, tax, disc, finalAmt, paid, remaining };
  }, [billForm.amount, billForm.taxAmount, billForm.discount, billForm.amountPaid]);

  const openAddModal = () => {
    setEditingBill(null);
    setBillForm(emptyBillForm());
    setFormModalOpen(true);
  };

  const openEditModal = (bill: BillRecord) => {
    setEditingBill(bill);
    setBillForm({
      title: bill.title || "",
      billNumber: bill.billNumber || "",
      vendorId: bill.vendorId || "",
      vendorName: bill.vendorName || bill.vendor?.businessName || bill.vendor?.name || "",
      vendorPhone: bill.vendorPhone || bill.vendor?.phone || "",
      extraPhones: parseExtraPhones(bill.extraPhones),
      personName: bill.personName || bill.vendor?.personName || "",
      bookingRef: bill.bookingRef || bill.vendor?.bookingCode || "",
      eventId: bill.eventId || "",
      billDate: bill.billDate ? bill.billDate.slice(0, 10) : "",
      dueDate: bill.dueDate ? bill.dueDate.slice(0, 10) : "",
      amount: String(bill.amount ?? 0),
      taxAmount: String(bill.taxAmount ?? 0),
      discount: String(bill.discount ?? 0),
      amountPaid: String(bill.amountPaid ?? 0),
      paymentMethod: bill.paymentMethod || "UPI",
      description: bill.description || "",
      fileUrl: bill.fileUrl || "",
      pdfUrl: bill.pdfUrl || "",
      notes: bill.notes || "",
    });
    setFormModalOpen(true);
  };

  const handleVendorSelect = (vendorId: string) => {
    const v = vendors.find((item) => item.id === vendorId);
    setBillForm((prev) => ({
      ...prev,
      vendorId,
      vendorName: v ? v.businessName || v.name : prev.vendorName,
      vendorPhone: v ? v.phone || prev.vendorPhone : prev.vendorPhone,
      personName: v ? v.personName || v.name || prev.personName : prev.personName,
      bookingRef: v && v.bookingCode ? v.bookingCode : prev.bookingRef,
    }));
  };

  const handleFileUpload = async (file: File, target: "image" | "pdf") => {
    const allowedImages = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (target === "image" && !allowedImages.includes(file.type)) {
      showToast("error", "Please upload JPG, JPEG, PNG, or WEBP image.");
      return;
    }
    if (target === "pdf" && file.type !== "application/pdf") {
      showToast("error", "Please upload a valid PDF file.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      showToast("error", "Attachment size must be under 15 MB.");
      return;
    }

    setUploadingFile(target);
    try {
      const fileToUpload =
        target === "image" ? await compressImageFile(file) : file;
      const fd = new FormData();
      fd.append("file", fileToUpload);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      setBillForm((prev) => ({
        ...prev,
        fileUrl: target === "image" ? data.url : prev.fileUrl,
        pdfUrl: target === "pdf" ? data.url : prev.pdfUrl,
      }));
      showToast("success", `${target === "pdf" ? "PDF" : "Bill image"} uploaded.`);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploadingFile(null);
    }
  };

  const handleSaveBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billForm.title.trim()) {
      showToast("error", "Bill title is required.");
      return;
    }
    if (formCalculations.base < 0 || formCalculations.tax < 0 || formCalculations.disc < 0) {
      showToast("error", "Amounts cannot be negative.");
      return;
    }
    if (formCalculations.paid > formCalculations.finalAmt + 0.01) {
      showToast("error", "Amount paid cannot exceed final bill amount.");
      return;
    }

    setSavingBill(true);
    try {
      const payload = {
        kind: "bill",
        ...(editingBill ? { id: editingBill.id } : {}),
        title: billForm.title.trim(),
        billNumber: billForm.billNumber.trim() || null,
        vendorId: billForm.vendorId || null,
        vendorName: billForm.vendorName.trim() || null,
        vendorPhone: billForm.vendorPhone.trim() || null,
        extraPhones: billForm.extraPhones.filter((x) => x.phone.trim()),
        personName: billForm.personName.trim() || null,
        bookingRef: billForm.bookingRef.trim() || null,
        eventId: billForm.eventId || null,
        billDate: billForm.billDate || null,
        dueDate: billForm.dueDate || null,
        amount: formCalculations.base,
        taxAmount: formCalculations.tax,
        discount: formCalculations.disc,
        amountPaid: formCalculations.paid,
        paymentMethod: billForm.paymentMethod || "UPI",
        description: billForm.description.trim() || null,
        fileUrl: billForm.fileUrl || null,
        pdfUrl: billForm.pdfUrl || null,
        notes: billForm.notes.trim() || null,
      };

      const res = await fetch("/api/finance", {
        method: editingBill ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save bill");

      showToast("success", editingBill ? "Bill updated successfully." : "Bill added successfully.");
      setFormModalOpen(false);
      await fetchFinanceData();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Failed to save bill");
    } finally {
      setSavingBill(false);
    }
  };

  const handleDeleteBill = async (bill: BillRecord) => {
    if (!window.confirm(`Delete bill "${bill.title}"? This action cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/finance?kind=bill&id=${encodeURIComponent(bill.id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to delete bill");
      showToast("success", "Bill deleted.");
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(bill.id);
        return next;
      });
      await fetchFinanceData();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Delete failed");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected bill(s)? This cannot be undone.`)) return;
    try {
      const ids = Array.from(selectedIds).join(",");
      const res = await fetch(`/api/finance?kind=bill&bulkIds=${encodeURIComponent(ids)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Bulk delete failed");
      showToast("success", `Deleted ${selectedIds.size} bill(s).`);
      setSelectedIds(new Set());
      await fetchFinanceData();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Bulk delete failed");
    }
  };

  const openPaymentModal = (bill: BillRecord) => {
    const finalAmt = Math.max(0, Number(bill.finalAmount || bill.amount || 0));
    const paid = Math.max(0, Number(bill.amountPaid || 0));
    const rem = Math.max(0, finalAmt - paid);
    setPaymentBill(bill);
    setPaymentForm(emptyPaymentForm(rem));
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentBill) return;
    const amt = Number(paymentForm.amount || 0);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast("error", "Enter a valid positive payment amount.");
      return;
    }

    setSavingPayment(true);
    try {
      const res = await fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "payment",
          billId: paymentBill.id,
          vendorId: paymentBill.vendorId || null,
          title: `Payment for ${paymentBill.title}`,
          amount: amt,
          paymentDate: paymentForm.paymentDate || new Date().toISOString().slice(0, 10),
          paymentMethod: paymentForm.paymentMethod || "UPI",
          referenceNo: paymentForm.referenceNo.trim() || null,
          notes: paymentForm.notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment");

      showToast("success", "Payment recorded in immutable ledger.");
      setPaymentBill(null);
      await fetchFinanceData();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Payment failed");
    } finally {
      setSavingPayment(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Bill Number",
      "Bill Title",
      "Vendor",
      "Phone",
      "Person",
      "Booking Ref",
      "Event",
      "Bill Date",
      "Due Date",
      "Base Amount",
      "Tax",
      "Discount",
      "Final Amount",
      "Amount Paid",
      "Remaining",
      "Status",
      "Payment Method",
    ];
    const rows = filteredBills.map((b) => {
      const finalAmt = Number(b.finalAmount || b.amount || 0);
      const paid = Number(b.amountPaid || 0);
      const rem = Math.max(0, finalAmt - paid);
      return [
        b.billNumber || "",
        b.title,
        b.vendor?.businessName || b.vendor?.name || b.vendorName || "",
        b.vendorPhone || b.vendor?.phone || "",
        b.personName || "",
        b.bookingRef || "",
        b.event?.name || "",
        b.billDate ? b.billDate.slice(0, 10) : "",
        b.dueDate ? b.dueDate.slice(0, 10) : "",
        String(b.amount || 0),
        String(b.taxAmount || 0),
        String(b.discount || 0),
        String(finalAmt),
        String(paid),
        String(rem),
        computeEffectiveStatus(b),
        b.paymentMethod || "",
      ];
    });

    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    triggerBlobDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "wedding-bills-export.csv");
    showToast("success", `Exported ${filteredBills.length} bill(s) to CSV.`);
  };

  const handleBulkFileChange = async (file: File) => {
    try {
      const isExcel = /\.(xlsx|xls)$/i.test(file.name);
      const parsed = isExcel ? await parseExcelFile(file) : await parseCsvFile(file);
      const headerMap = parsed.headers.map((h) => h.toLowerCase());
      const findCol = (keys: string[]) => headerMap.findIndex((h) => keys.some((k) => h.includes(k)));

      const iTitle = findCol(["title", "bill name", "item"]);
      const iNum = findCol(["bill no", "bill number", "invoice", "number"]);
      const iVendor = findCol(["vendor"]);
      const iPhone = findCol(["phone", "mobile"]);
      const iBooking = findCol(["booking"]);
      const iAmt = findCol(["amount", "bill amount", "base"]);
      const iTax = findCol(["tax"]);
      const iDisc = findCol(["discount"]);
      const iPaid = findCol(["paid"]);
      const iDate = findCol(["bill date", "date"]);
      const iDue = findCol(["due"]);
      const iMethod = findCol(["method", "mode"]);
      const iDesc = findCol(["desc", "note"]);

      const mapped = parsed.rows
        .filter((r) => r.some((cell) => cell.trim() !== ""))
        .map((r, idx) => ({
          title: (iTitle >= 0 ? r[iTitle] : r[0]) || `Imported Bill #${idx + 1}`,
          billNumber: iNum >= 0 ? r[iNum] || "" : "",
          vendorName: iVendor >= 0 ? r[iVendor] || "" : "",
          vendorPhone: iPhone >= 0 ? r[iPhone] || "" : "",
          bookingRef: iBooking >= 0 ? r[iBooking] || "" : "",
          amount: Math.max(0, Number(iAmt >= 0 ? r[iAmt] : r[1]) || 0),
          taxAmount: Math.max(0, Number(iTax >= 0 ? r[iTax] : 0) || 0),
          discount: Math.max(0, Number(iDisc >= 0 ? r[iDisc] : 0) || 0),
          amountPaid: Math.max(0, Number(iPaid >= 0 ? r[iPaid] : 0) || 0),
          billDate: iDate >= 0 ? r[iDate] || "" : "",
          dueDate: iDue >= 0 ? r[iDue] || "" : "",
          paymentMethod: (iMethod >= 0 ? r[iMethod] : "") || "UPI",
          description: iDesc >= 0 ? r[iDesc] || "" : "",
        }));

      if (mapped.length === 0) {
        showToast("error", "No valid rows found in file.");
        return;
      }
      setBulkPreviewRows(mapped);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Failed to parse file");
    }
  };

  const handleConfirmBulkImport = async () => {
    if (bulkPreviewRows.length === 0) return;
    setBulkImporting(true);
    try {
      const res = await fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "bulk_bills", bills: bulkPreviewRows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Bulk import failed");
      showToast("success", `Imported ${data.count ?? bulkPreviewRows.length} bill(s).`);
      setBulkImportOpen(false);
      setBulkPreviewRows([]);
      await fetchFinanceData();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Bulk import failed");
    } finally {
      setBulkImporting(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredBills.length && filteredBills.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredBills.map((b) => b.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#451526] sm:text-3xl">Bills &amp; Payments</h1>
          <p className="mt-1 text-sm text-[#6B5A5A]">
            Track vendor invoices, taxes, discounts, PDF/image attachments, and immutable payment history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBulkImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6B879]/50 bg-white px-3.5 py-2 text-xs font-semibold text-[#451526] shadow-sm transition hover:bg-[#FFF9F0]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#641E32]" />
            Bulk Import
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6B879]/50 bg-white px-3.5 py-2 text-xs font-semibold text-[#451526] shadow-sm transition hover:bg-[#FFF9F0]"
          >
            <Download className="h-4 w-4 text-[#641E32]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#641E32] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#451526]"
          >
            <Plus className="h-4 w-4" />
            Add Bill
          </button>
        </div>
      </div>

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-[#E8DCD0] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B5A5A]">Total Bills</p>
          <p className="mt-1.5 text-2xl font-bold text-[#292020]">{kpi.totalBills}</p>
        </div>
        <div className="rounded-2xl border border-[#E8DCD0] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B5A5A]">Total Bill Amount</p>
          <p className="mt-1.5 text-lg font-bold text-[#451526] sm:text-xl">{formatINR(kpi.totalAmount)}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Paid Amount</p>
          <p className="mt-1.5 text-lg font-bold text-emerald-800 sm:text-xl">{formatINR(kpi.paidAmount)}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">Pending Amount</p>
          <p className="mt-1.5 text-lg font-bold text-amber-800 sm:text-xl">{formatINR(kpi.pendingAmount)}</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">Overdue Bills</p>
          <p className="mt-1.5 text-2xl font-bold text-rose-800">{kpi.overdueCount}</p>
        </div>
        <div className="rounded-2xl border border-[#D6B879]/50 bg-[#FFF9F0] p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#641E32]">Partially Paid</p>
          <p className="mt-1.5 text-2xl font-bold text-[#641E32]">{kpi.partialCount}</p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl border border-[#E8DCD0] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7A7A]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by bill number, vendor, person, booking ref, event, or txn ref..."
              className="w-full rounded-xl border border-[#E8DCD0] bg-[#FFFDF9] py-2 pl-9 pr-9 text-sm text-[#292020] placeholder:text-[#9A8A8A] focus:border-[#641E32] focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C7A7A] hover:text-[#292020]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick status pills */}
            {(["All", "Paid", "Partially Paid", "Unpaid", "Overdue"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  statusFilter === st
                    ? "bg-[#641E32] text-white"
                    : "bg-[#F5EDE2] text-[#451526] hover:bg-[#EADBC8]"
                }`}
              >
                {st}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                showFilters || activeFilterCount > 0
                  ? "border-[#641E32] bg-[#641E32]/10 text-[#641E32]"
                  : "border-[#E8DCD0] bg-white text-[#451526]"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              Filters
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[#641E32] px-1.5 py-0.5 text-[10px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void fetchFinanceData()}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#451526] hover:bg-[#FFF9F0]"
              title="Refresh"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Advanced Filter Panel */}
        {showFilters && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#F0E6DA] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-[#6B5A5A]">Vendor</label>
              <select
                value={vendorFilter}
                onChange={(e) => setVendorFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs text-[#292020]"
              >
                <option value="All">All Vendors</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.businessName || v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-[#6B5A5A]">Event</label>
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs text-[#292020]"
              >
                <option value="All">All Events</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-[#6B5A5A]">Booking Ref</label>
              <select
                value={bookingFilter}
                onChange={(e) => setBookingFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs text-[#292020]"
              >
                <option value="All">All Bookings</option>
                {bookingOptions.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-[#6B5A5A]">Payment Method</label>
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs text-[#292020]"
              >
                <option value="All">All Methods</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-[#6B5A5A]">Bill Date From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs text-[#292020]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-[#6B5A5A]">Bill Date To</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs text-[#292020]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-[#6B5A5A]">Min Amount (₹)</label>
              <input
                type="number"
                min="0"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs text-[#292020]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-[#6B5A5A]">Max Amount (₹)</label>
              <input
                type="number"
                min="0"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                placeholder="Any"
                className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs text-[#292020]"
              />
            </div>
          </div>
        )}

        {/* Active Result Count & Bulk Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5A5A]">
          <div className="flex items-center gap-2">
            <span>
              Showing <strong className="text-[#292020]">{filteredBills.length}</strong> of{" "}
              <strong className="text-[#292020]">{bills.length}</strong> bills
            </span>
            {(activeFilterCount > 0 || debouncedSearch) && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="font-semibold text-[#641E32] underline hover:text-[#451526]"
              >
                Clear All Filters
              </button>
            )}
          </div>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2 rounded-lg bg-[#641E32]/10 px-3 py-1 text-xs font-semibold text-[#641E32]">
              <span>{selectedIds.size} selected</span>
              <button
                type="button"
                onClick={handleBulkDelete}
                className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 text-[11px] text-white hover:bg-rose-700"
              >
                <Trash2 className="h-3 w-3" />
                Delete Selected
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bills List: Loading / Empty / Desktop Table / Mobile Cards */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-[#E8DCD0] bg-white/70" />
          ))}
        </div>
      ) : filteredBills.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6B879] bg-white p-10 text-center">
          <Receipt className="mx-auto h-10 w-10 text-[#D6B879]" />
          <h3 className="mt-3 font-serif text-lg font-semibold text-[#451526]">No bills match your filters</h3>
          <p className="mt-1 text-sm text-[#6B5A5A]">
            Try clearing your filters or add a new vendor bill to start tracking payments.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {(activeFilterCount > 0 || debouncedSearch) && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="rounded-xl border border-[#E8DCD0] px-4 py-2 text-xs font-semibold text-[#451526]"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={openAddModal}
              className="rounded-xl bg-[#641E32] px-4 py-2 text-xs font-semibold text-white"
            >
              + Add Bill
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Compact Table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-[#E8DCD0] bg-white shadow-sm lg:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E8DCD0] bg-[#FAF4EC] text-[11px] font-semibold uppercase tracking-wider text-[#641E32]">
                <tr>
                  <th className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === filteredBills.length && filteredBills.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-[#D6B879]"
                    />
                  </th>
                  <th className="p-3">Bill No</th>
                  <th className="p-3">Bill Title</th>
                  <th className="p-3">Vendor</th>
                  <th className="p-3">Booking / Event</th>
                  <th className="p-3">Dates</th>
                  <th className="p-3 text-right">Final</th>
                  <th className="p-3 text-right">Paid</th>
                  <th className="p-3 text-right">Remaining</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E6DA]">
                {filteredBills.map((bill) => {
                  const finalAmt = Math.max(0, Number(bill.finalAmount || bill.amount || 0));
                  const paid = Math.max(0, Number(bill.amountPaid || 0));
                  const remaining = Math.max(0, finalAmt - paid);
                  const status = computeEffectiveStatus(bill);
                  const vendorDisplay = bill.vendor?.businessName || bill.vendor?.name || bill.vendorName || "—";
                  const phone = bill.vendorPhone || bill.vendor?.phone || "";
                  const telHref = buildTelHref(phone);
                  const waHref = buildWhatsAppHref(phone);
                  const attachmentUrl = bill.pdfUrl || bill.fileUrl;

                  return (
                    <tr key={bill.id} className="transition hover:bg-[#FFF9F0]/60">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(bill.id)}
                          onChange={() => toggleSelectOne(bill.id)}
                          className="rounded border-[#D6B879]"
                        />
                      </td>
                      <td className="p-3 font-mono text-[11px] text-[#6B5A5A]">
                        {bill.billNumber || "—"}
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-[#292020]">{bill.title}</div>
                        {bill.personName && <div className="text-[11px] text-[#6B5A5A]">{bill.personName}</div>}
                      </td>
                      <td className="p-3">
                        <div className="font-medium text-[#292020]">{vendorDisplay}</div>
                        {phone && <div className="text-[11px] text-[#6B5A5A]">{phone}</div>}
                        {parseExtraPhones(bill.extraPhones).map((c, idx) => {
                          const cTel = buildTelHref(c.phone);
                          const cWa = buildWhatsAppHref(c.phone);
                          return (
                            <div key={idx} className="mt-0.5 flex items-center gap-1 text-[10px] text-[#6B5A5A]">
                              <span>
                                {c.label ? `${c.label}: ` : ""}
                                {c.phone}
                              </span>
                              {cTel && (
                                <a href={cTel} title={`Call ${c.phone}`} className="text-blue-700 hover:underline">
                                  <Phone className="inline h-3 w-3" />
                                </a>
                              )}
                              {cWa && (
                                <a href={cWa} target="_blank" rel="noopener noreferrer" title={`WhatsApp ${c.phone}`} className="text-emerald-700 hover:underline">
                                  <MessageCircle className="inline h-3 w-3" />
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </td>
                      <td className="p-3 text-[#6B5A5A]">
                        <div>{bill.bookingRef || "—"}</div>
                        {bill.event?.name && (
                          <span className="inline-block rounded bg-[#F5EDE2] px-1.5 py-0.5 text-[10px] text-[#451526]">
                            {bill.event.name}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-[11px] text-[#6B5A5A]">
                        <div>Bill: {formatDate(bill.billDate)}</div>
                        {bill.dueDate && <div>Due: {formatDate(bill.dueDate)}</div>}
                      </td>
                      <td className="p-3 text-right font-semibold text-[#292020]">{formatINR(finalAmt)}</td>
                      <td className="p-3 text-right font-medium text-emerald-700">{formatINR(paid)}</td>
                      <td className="p-3 text-right font-semibold text-rose-700">{formatINR(remaining)}</td>
                      <td className="p-3">
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass(status)}`}>
                          {status}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewBill(bill)}
                            title="View Bill & History"
                            className="rounded-lg p-1.5 text-[#451526] hover:bg-[#F5EDE2]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(bill)}
                            title="Edit Bill"
                            className="rounded-lg p-1.5 text-[#451526] hover:bg-[#F5EDE2]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          {remaining > 0.01 && (
                            <button
                              type="button"
                              onClick={() => openPaymentModal(bill)}
                              title="Add Payment"
                              className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {attachmentUrl && (
                            <a
                              href={attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download
                              title="Download Attachment"
                              className="rounded-lg p-1.5 text-[#641E32] hover:bg-[#F5EDE2]"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          )}
                          {telHref && (
                            <a
                              href={telHref}
                              title={`Call ${phone}`}
                              className="rounded-lg p-1.5 text-blue-700 hover:bg-blue-50"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                          )}
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`WhatsApp ${phone}`}
                              className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteBill(bill)}
                            title="Delete Bill"
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="space-y-3 lg:hidden">
            {filteredBills.map((bill) => {
              const finalAmt = Math.max(0, Number(bill.finalAmount || bill.amount || 0));
              const paid = Math.max(0, Number(bill.amountPaid || 0));
              const remaining = Math.max(0, finalAmt - paid);
              const status = computeEffectiveStatus(bill);
              const vendorDisplay = bill.vendor?.businessName || bill.vendor?.name || bill.vendorName || "No Vendor";
              const phone = bill.vendorPhone || bill.vendor?.phone || "";
              const telHref = buildTelHref(phone);
              const waHref = buildWhatsAppHref(phone);
              const attachmentUrl = bill.pdfUrl || bill.fileUrl;

              return (
                <div key={bill.id} className="rounded-2xl border border-[#E8DCD0] bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-[#6B5A5A]">{bill.billNumber || "No Bill #"}</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(status)}`}>
                          {status}
                        </span>
                      </div>
                      <h3 className="mt-1 font-serif text-base font-bold text-[#292020]">{bill.title}</h3>
                      <p className="text-xs text-[#6B5A5A]">
                        {vendorDisplay} {bill.event?.name ? `• ${bill.event.name}` : ""}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(bill.id)}
                      onChange={() => toggleSelectOne(bill.id)}
                      className="mt-1 rounded border-[#D6B879]"
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#FAF4EC] p-2.5 text-center text-xs">
                    <div>
                      <span className="block text-[10px] text-[#6B5A5A]">Final</span>
                      <strong className="text-[#292020]">{formatINR(finalAmt)}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-emerald-700">Paid</span>
                      <strong className="text-emerald-700">{formatINR(paid)}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-rose-700">Remaining</span>
                      <strong className="text-rose-700">{formatINR(remaining)}</strong>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#6B5A5A]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> Bill: {formatDate(bill.billDate)}
                    </span>
                    {bill.dueDate && <span>Due: {formatDate(bill.dueDate)}</span>}
                  </div>

                  {parseExtraPhones(bill.extraPhones).length > 0 && (
                    <div className="mt-2.5 space-y-1.5 rounded-xl border border-[#E8DCD0] bg-[#FFFDF9] p-2.5">
                      <span className="block text-[10px] font-semibold uppercase text-[#6B5A5A]">Additional Contacts</span>
                      {parseExtraPhones(bill.extraPhones).map((c, idx) => {
                        const cTel = buildTelHref(c.phone);
                        const cWa = buildWhatsAppHref(c.phone);
                        return (
                          <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate text-[#292020]">
                              {c.label ? <strong>{c.label}: </strong> : null}
                              {c.phone}
                            </span>
                            <div className="flex items-center gap-1">
                              {cTel && (
                                <a href={cTel} className="rounded-lg bg-blue-50 p-1.5 text-blue-700" title={`Call ${c.phone}`}>
                                  <Phone className="h-3 w-3" />
                                </a>
                              )}
                              {cWa && (
                                <a href={cWa} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700" title={`WhatsApp ${c.phone}`}>
                                  <MessageCircle className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#F0E6DA] pt-3">
                    {telHref && (
                      <a
                        href={telHref}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-semibold text-blue-700"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Call
                      </a>
                    )}
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    )}
                    {remaining > 0.01 && (
                      <button
                        type="button"
                        onClick={() => openPaymentModal(bill)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#641E32] px-2.5 py-2 text-xs font-semibold text-white"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Pay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewBill(bill)}
                      className="inline-flex items-center justify-center rounded-xl border border-[#E8DCD0] px-2.5 py-2 text-xs font-semibold text-[#451526]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(bill)}
                      className="inline-flex items-center justify-center rounded-xl border border-[#E8DCD0] px-2.5 py-2 text-xs font-semibold text-[#451526]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    {attachmentUrl && (
                      <a
                        href={attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="inline-flex items-center justify-center rounded-xl border border-[#E8DCD0] px-2.5 py-2 text-xs font-semibold text-[#641E32]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteBill(bill)}
                      className="inline-flex items-center justify-center rounded-xl border border-rose-200 px-2.5 py-2 text-xs font-semibold text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Bill Modal */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#D6B879]/50 bg-[#FFFDF9] p-5 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between border-b border-[#E8DCD0] pb-3">
              <h2 className="font-serif text-xl font-bold text-[#451526]">
                {editingBill ? "Edit Bill" : "Add New Bill"}
              </h2>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="rounded-lg p-1.5 text-[#6B5A5A] hover:bg-[#F5EDE2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBill} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Bill Title *</label>
                  <input
                    type="text"
                    required
                    value={billForm.title}
                    onChange={(e) => setBillForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g., Mandap Floral Decoration Bill"
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Bill / Invoice Number</label>
                  <input
                    type="text"
                    value={billForm.billNumber}
                    onChange={(e) => setBillForm((p) => ({ ...p, billNumber: e.target.value }))}
                    placeholder="INV-2027-001"
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Link Existing Vendor / Booking</label>
                  <select
                    value={billForm.vendorId}
                    onChange={(e) => handleVendorSelect(e.target.value)}
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Optional: Select Vendor --</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.businessName || v.name} ({v.phone})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Event</label>
                  <select
                    value={billForm.eventId}
                    onChange={(e) => setBillForm((p) => ({ ...p, eventId: e.target.value }))}
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Optional: Select Event --</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Vendor Name</label>
                  <input
                    type="text"
                    value={billForm.vendorName}
                    onChange={(e) => setBillForm((p) => ({ ...p, vendorName: e.target.value }))}
                    placeholder="Vendor or Shop Name"
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Vendor Phone Number</label>
                  <input
                    type="tel"
                    value={billForm.vendorPhone}
                    onChange={(e) => setBillForm((p) => ({ ...p, vendorPhone: e.target.value }))}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2 rounded-xl border border-[#E8DCD0] bg-[#FAF4EC]/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#451526]">
                      Additional Phone Numbers ({billForm.extraPhones.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setBillForm((p) => ({
                          ...p,
                          extraPhones: [...p.extraPhones, { label: "", phone: "" }],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#641E32] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#451526]"
                    >
                      <Plus className="h-3 w-3" /> Add Number
                    </button>
                  </div>
                  {billForm.extraPhones.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {billForm.extraPhones.map((item, idx) => (
                        <div key={idx} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) =>
                              setBillForm((p) => ({
                                ...p,
                                extraPhones: p.extraPhones.map((row, i) =>
                                  i === idx ? { ...row, label: e.target.value } : row
                                ),
                              }))
                            }
                            placeholder="Label (e.g., Manager, Owner)"
                            className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs sm:w-44"
                          />
                          <input
                            type="tel"
                            value={item.phone}
                            onChange={(e) =>
                              setBillForm((p) => ({
                                ...p,
                                extraPhones: p.extraPhones.map((row, i) =>
                                  i === idx ? { ...row, phone: e.target.value } : row
                                ),
                              }))
                            }
                            placeholder="10-digit mobile number"
                            className="flex-1 rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setBillForm((p) => ({
                                ...p,
                                extraPhones: p.extraPhones.filter((_, i) => i !== idx),
                              }))
                            }
                            className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                            title="Remove number"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Contact Person Name</label>
                  <input
                    type="text"
                    value={billForm.personName}
                    onChange={(e) => setBillForm((p) => ({ ...p, personName: e.target.value }))}
                    placeholder="Person handling this bill"
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Booking Reference</label>
                  <input
                    type="text"
                    value={billForm.bookingRef}
                    onChange={(e) => setBillForm((p) => ({ ...p, bookingRef: e.target.value }))}
                    placeholder="BK-001"
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Bill Date</label>
                  <input
                    type="date"
                    value={billForm.billDate}
                    onChange={(e) => setBillForm((p) => ({ ...p, billDate: e.target.value }))}
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Due Date</label>
                  <input
                    type="date"
                    value={billForm.dueDate}
                    onChange={(e) => setBillForm((p) => ({ ...p, dueDate: e.target.value }))}
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="rounded-2xl border border-[#D6B879]/50 bg-[#FAF4EC] p-4">
                <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#641E32]">
                  <IndianRupee className="h-3.5 w-3.5" /> Amount &amp; Payment Breakdown
                </h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#451526]">Bill Amount *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={billForm.amount}
                      onChange={(e) => setBillForm((p) => ({ ...p, amount: e.target.value }))}
                      className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#451526]">Tax (+)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={billForm.taxAmount}
                      onChange={(e) => setBillForm((p) => ({ ...p, taxAmount: e.target.value }))}
                      className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#451526]">Discount (-)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={billForm.discount}
                      onChange={(e) => setBillForm((p) => ({ ...p, discount: e.target.value }))}
                      className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#451526]">Amount Paid</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={billForm.amountPaid}
                      onChange={(e) => setBillForm((p) => ({ ...p, amountPaid: e.target.value }))}
                      className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#451526]">Method</label>
                    <select
                      value={billForm.paymentMethod}
                      onChange={(e) => setBillForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                      className="w-full rounded-lg border border-[#E8DCD0] bg-white px-2.5 py-1.5 text-sm"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8DCD0] pt-3 text-xs">
                  <span>
                    Final Amount: <strong className="text-[#451526]">{formatINR(formCalculations.finalAmt)}</strong>
                  </span>
                  <span>
                    Remaining Balance:{" "}
                    <strong className="text-rose-700">{formatINR(formCalculations.remaining)}</strong>
                  </span>
                </div>
              </div>

              {/* Attachments */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E8DCD0] bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#451526]">
                      <ImageIcon className="h-4 w-4 text-[#641E32]" /> Bill Image (JPG/PNG/WEBP)
                    </span>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f, "image");
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingFile === "image"}
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F5EDE2] px-2.5 py-1 text-xs font-semibold text-[#451526]"
                    >
                      {uploadingFile === "image" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                      {billForm.fileUrl ? "Replace" : "Upload"}
                    </button>
                  </div>
                  {billForm.fileUrl && (
                    <div className="mt-2 flex items-center justify-between rounded-lg bg-[#FAF4EC] px-2.5 py-1.5 text-[11px]">
                      <a href={billForm.fileUrl} target="_blank" rel="noopener noreferrer" className="truncate text-[#641E32] underline">
                        View Uploaded Image
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm("Remove bill image attachment?")) {
                            setBillForm((p) => ({ ...p, fileUrl: "" }));
                          }
                        }}
                        className="text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[#E8DCD0] bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#451526]">
                      <FileText className="h-4 w-4 text-[#641E32]" /> PDF Attachment
                    </span>
                    <input
                      ref={pdfInputRef}
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f, "pdf");
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingFile === "pdf"}
                      onClick={() => pdfInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F5EDE2] px-2.5 py-1 text-xs font-semibold text-[#451526]"
                    >
                      {uploadingFile === "pdf" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                      {billForm.pdfUrl ? "Replace" : "Upload"}
                    </button>
                  </div>
                  {billForm.pdfUrl && (
                    <div className="mt-2 flex items-center justify-between rounded-lg bg-[#FAF4EC] px-2.5 py-1.5 text-[11px]">
                      <a href={billForm.pdfUrl} target="_blank" rel="noopener noreferrer" className="truncate text-[#641E32] underline">
                        View Uploaded PDF
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm("Remove PDF attachment?")) {
                            setBillForm((p) => ({ ...p, pdfUrl: "" }));
                          }
                        }}
                        className="text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#451526]">Description &amp; Notes</label>
                <textarea
                  rows={2}
                  value={billForm.description}
                  onChange={(e) => setBillForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Bill items, agreed terms, or remarks..."
                  className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E8DCD0] pt-3">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="rounded-xl border border-[#E8DCD0] px-4 py-2 text-xs font-semibold text-[#451526]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBill}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#641E32] px-5 py-2 text-xs font-semibold text-white hover:bg-[#451526] disabled:opacity-60"
                >
                  {savingBill && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingBill ? "Save Changes" : "Create Bill"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Bill & Immutable Payment History Modal */}
      {viewBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#D6B879]/50 bg-[#FFFDF9] p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between border-b border-[#E8DCD0] pb-3">
              <div>
                <span className="font-mono text-xs text-[#6B5A5A]">{viewBill.billNumber || "No Bill Number"}</span>
                <h2 className="font-serif text-xl font-bold text-[#451526]">{viewBill.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setViewBill(null)}
                className="rounded-lg p-1.5 text-[#6B5A5A] hover:bg-[#F5EDE2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div className="rounded-xl bg-[#FAF4EC] p-3">
                <span className="text-[#6B5A5A]">Base</span>
                <p className="mt-0.5 font-bold text-[#292020]">{formatINR(viewBill.amount)}</p>
              </div>
              <div className="rounded-xl bg-[#FAF4EC] p-3">
                <span className="text-[#6B5A5A]">Final</span>
                <p className="mt-0.5 font-bold text-[#451526]">{formatINR(viewBill.finalAmount || viewBill.amount)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <span className="text-emerald-700">Paid</span>
                <p className="mt-0.5 font-bold text-emerald-800">{formatINR(viewBill.amountPaid)}</p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <span className="text-rose-700">Remaining</span>
                <p className="mt-0.5 font-bold text-rose-800">
                  {formatINR(Math.max(0, (viewBill.finalAmount || viewBill.amount) - viewBill.amountPaid))}
                </p>
              </div>
            </div>

            {(viewBill.vendorPhone || viewBill.vendor?.phone || parseExtraPhones(viewBill.extraPhones).length > 0) && (
              <div className="mt-4 rounded-xl border border-[#E8DCD0] bg-white p-3">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#641E32]">Contact Numbers</h3>
                <div className="space-y-2">
                  {[
                    ...(viewBill.vendorPhone || viewBill.vendor?.phone
                      ? [{ label: "Primary", phone: viewBill.vendorPhone || viewBill.vendor?.phone || "" }]
                      : []),
                    ...parseExtraPhones(viewBill.extraPhones),
                  ].map((c, idx) => {
                    const tel = buildTelHref(c.phone);
                    const wa = buildWhatsAppHref(c.phone);
                    return (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF4EC] px-3 py-2 text-xs">
                        <div>
                          <span className="font-semibold text-[#451526]">{c.label || `Contact ${idx + 1}`}: </span>
                          <span className="font-mono text-[#292020]">{c.phone}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {tel && (
                            <a
                              href={tel}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700"
                            >
                              <Phone className="h-3 w-3" /> Call
                            </a>
                          )}
                          {wa && (
                            <a
                              href={wa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"
                            >
                              <MessageCircle className="h-3 w-3" /> WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(viewBill.fileUrl || viewBill.pdfUrl) && (
              <div className="mt-4 space-y-3">
                {viewBill.fileUrl && (
                  <div className="overflow-hidden rounded-xl border border-[#E8DCD0] bg-white p-2">
                    <img
                      src={viewBill.fileUrl}
                      alt={viewBill.title}
                      className="max-h-72 w-full rounded-lg object-contain"
                    />
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {viewBill.fileUrl && (
                    <a
                      href={viewBill.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-xs font-semibold text-[#451526]"
                    >
                      <ImageIcon className="h-4 w-4 text-[#641E32]" />
                      Preview / Download Image
                    </a>
                  )}
                  {viewBill.pdfUrl && (
                    <a
                      href={viewBill.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-xs font-semibold text-[#451526]"
                    >
                      <FileText className="h-4 w-4 text-[#641E32]" />
                      Open / Download PDF
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-serif text-sm font-bold text-[#451526]">Immutable Payment History</h3>
                {Math.max(0, (viewBill.finalAmount || viewBill.amount) - viewBill.amountPaid) > 0.01 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewBill;
                      setViewBill(null);
                      openPaymentModal(target);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#641E32] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Payment
                  </button>
                )}
              </div>
              {viewBill.payments && viewBill.payments.length > 0 ? (
                <div className="space-y-2">
                  {viewBill.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#292020]">
                          {formatINR(p.amount)} • {p.paymentMethod}
                        </p>
                        <p className="text-[11px] text-[#6B5A5A]">
                          {formatDate(p.paymentDate)} {p.referenceNo ? `• Ref: ${p.referenceNo}` : ""}
                        </p>
                        {p.notes && <p className="text-[11px] text-[#6B5A5A]">{p.notes}</p>}
                      </div>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Recorded
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-[#E8DCD0] p-4 text-center text-xs text-[#6B5A5A]">
                  No individual payment entries recorded yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Partial / Full Payment Modal */}
      {paymentBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#D6B879]/50 bg-[#FFFDF9] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8DCD0] pb-3">
              <h2 className="font-serif text-lg font-bold text-[#451526]">Record Payment</h2>
              <button
                type="button"
                onClick={() => setPaymentBill(null)}
                className="rounded-lg p-1 text-[#6B5A5A] hover:bg-[#F5EDE2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="mt-4 space-y-3">
              <div className="rounded-xl bg-[#FAF4EC] p-3 text-xs">
                <p className="font-semibold text-[#451526]">{paymentBill.title}</p>
                <p className="mt-1 text-[#6B5A5A]">
                  Remaining:{" "}
                  <strong className="text-rose-700">
                    {formatINR(Math.max(0, (paymentBill.finalAmount || paymentBill.amount) - paymentBill.amountPaid))}
                  </strong>
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#451526]">Payment Amount (₹) *</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm((p) => ({ ...p, amount: e.target.value }))}
                  className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Payment Date</label>
                  <input
                    type="date"
                    value={paymentForm.paymentDate}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, paymentDate: e.target.value }))}
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#451526]">Method</label>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                    className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#451526]">Transaction Reference</label>
                <input
                  type="text"
                  value={paymentForm.referenceNo}
                  onChange={(e) => setPaymentForm((p) => ({ ...p, referenceNo: e.target.value }))}
                  placeholder="UTR / Cheque No / Receipt ID"
                  className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#451526]">Notes</label>
                <input
                  type="text"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Optional payment note"
                  className="w-full rounded-xl border border-[#E8DCD0] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentBill(null)}
                  className="rounded-xl border border-[#E8DCD0] px-4 py-2 text-xs font-semibold text-[#451526]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#641E32] px-4 py-2 text-xs font-semibold text-white"
                >
                  {savingPayment && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Bill Import Modal */}
      {bulkImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#D6B879]/50 bg-[#FFFDF9] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8DCD0] pb-3">
              <h2 className="font-serif text-lg font-bold text-[#451526]">Bulk Import Bills (CSV / Excel)</h2>
              <button
                type="button"
                onClick={() => {
                  setBulkImportOpen(false);
                  setBulkPreviewRows([]);
                }}
                className="rounded-lg p-1 text-[#6B5A5A] hover:bg-[#F5EDE2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <p className="text-xs text-[#6B5A5A]">
                Upload a <code>.csv</code>, <code>.xlsx</code>, or <code>.xls</code> file with columns such as{" "}
                <strong>Title, Bill Number, Vendor, Phone, Booking, Amount, Tax, Discount, Paid, Date, Due Date, Method</strong>.
              </p>
              <input
                ref={bulkFileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleBulkFileChange(f);
                }}
                className="block w-full rounded-xl border border-[#E8DCD0] bg-white p-2 text-xs"
              />

              {bulkPreviewRows.length > 0 && (
                <div className="max-h-60 overflow-auto rounded-xl border border-[#E8DCD0] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF4EC] text-[11px] font-semibold text-[#641E32]">
                      <tr>
                        <th className="p-2">Title</th>
                        <th className="p-2">Vendor</th>
                        <th className="p-2 text-right">Amount</th>
                        <th className="p-2 text-right">Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E6DA]">
                      {bulkPreviewRows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="p-2 font-medium">{row.title}</td>
                          <td className="p-2 text-[#6B5A5A]">{row.vendorName || "—"}</td>
                          <td className="p-2 text-right">{formatINR(row.amount + row.taxAmount - row.discount)}</td>
                          <td className="p-2 text-right text-emerald-700">{formatINR(row.amountPaid)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBulkImportOpen(false);
                    setBulkPreviewRows([]);
                  }}
                  className="rounded-xl border border-[#E8DCD0] px-4 py-2 text-xs font-semibold text-[#451526]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={bulkPreviewRows.length === 0 || bulkImporting}
                  onClick={() => void handleConfirmBulkImport()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#641E32] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {bulkImporting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Import {bulkPreviewRows.length} Bill(s)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
