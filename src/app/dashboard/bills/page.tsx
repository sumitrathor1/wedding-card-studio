"use client";

import { Plus, Receipt, ShieldCheck, Trash2, Upload } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Badge, Button, Input } from "@/components/ui/primitives";

interface BillItem {
  id: string;
  title: string;
  vendorName: string;
  billNumber: string;
  amount: number;
  billDate: string;
  dueDate: string;
  paymentStatus: string;
  fileUrl: string;
}

interface PaymentItem {
  id: string;
  title: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  paidBy: string;
  referenceNo: string;
}

interface VendorLite {
  id: string;
  vendorName: string;
}

export default function BillsPaymentsPage() {
  const [bills, setBills] = useState<BillItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [vendors, setVendors] = useState<VendorLite[]>([]);

  const [billForm, setBillForm] = useState({
    title: "",
    vendorName: "",
    vendorId: "",
    billNumber: "",
    amount: 0,
    billDate: new Date().toISOString().slice(0, 10),
    dueDate: "",
    fileUrl: "",
  });

  const [payForm, setPayForm] = useState({
    title: "",
    vendorId: "",
    amount: 0,
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMethod: "UPI",
    paidBy: "",
    referenceNo: "",
  });

  const load = async () => {
    const res = await fetch("/api/finance");
    const d = await res.json();
    if (res.ok) {
      setBills(d.bills || []);
      setPayments(d.payments || []);
      setVendors(d.vendors || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/finance")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!active || !ok) return;
        setBills(d.bills || []);
        setPayments(d.payments || []);
        setVendors(d.vendors || []);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
          Bills, Invoices &amp; Payment Audit Trail
        </h1>
        <p className="text-xs text-[#292020]/70">
          Upload vendor bills and record immutable payment transactions
        </p>
      </div>

      {/* Bills */}
      <section className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#641E32] flex items-center gap-2">
          <Receipt className="w-4 h-4" />
          Upload &amp; Track Bills
        </h2>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/finance", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...billForm, kind: "bill" }),
            });
            setBillForm({
              title: "",
              vendorName: "",
              vendorId: "",
              billNumber: "",
              amount: 0,
              billDate: new Date().toISOString().slice(0, 10),
              dueDate: "",
              fileUrl: "",
            });
            load();
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
        >
          <Input
            required
            placeholder="Bill Title *"
            value={billForm.title}
            onChange={(e) =>
              setBillForm({ ...billForm, title: e.target.value })
            }
          />
          <Input
            placeholder="Vendor Name"
            value={billForm.vendorName}
            onChange={(e) =>
              setBillForm({ ...billForm, vendorName: e.target.value })
            }
          />
          <Input
            required
            type="number"
            placeholder="Bill Amount (₹) *"
            value={billForm.amount || ""}
            onChange={(e) =>
              setBillForm({ ...billForm, amount: Number(e.target.value) || 0 })
            }
          />
          <Input
            type="date"
            value={billForm.dueDate}
            onChange={(e) =>
              setBillForm({ ...billForm, dueDate: e.target.value })
            }
          />
          <label className="inline-flex items-center justify-center gap-1.5 h-9 rounded-lg border border-zinc-200 text-xs cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {billForm.fileUrl ? "Bill Attached" : "Upload Bill Image/PDF"}
            <input
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const fd = new FormData();
                fd.append("file", f);
                const r = await fetch("/api/upload", {
                  method: "POST",
                  body: fd,
                });
                const d = await r.json();
                if (r.ok && d.url)
                  setBillForm((p) => ({ ...p, fileUrl: d.url }));
              }}
            />
          </label>
          <Button type="submit" variant="primary">
            <Plus className="w-3.5 h-3.5" />
            Add Bill
          </Button>
        </form>

        <div className="space-y-2">
          {bills.map((b) => (
            <div
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/25 text-xs"
            >
              <div>
                <strong>{b.title}</strong> ({b.vendorName || "Vendor"}) • ₹
                {b.amount.toLocaleString("en-IN")}{" "}
                {b.dueDate ? `• Due: ${b.dueDate}` : ""}{" "}
                {b.fileUrl && (
                  <a
                    href={b.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#641E32] underline ml-1"
                  >
                    View File
                  </a>
                )}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={b.paymentStatus}
                  onChange={async (e) => {
                    await fetch("/api/finance", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        kind: "bill",
                        id: b.id,
                        paymentStatus: e.target.value,
                      }),
                    });
                    load();
                  }}
                  className="h-7 rounded border border-zinc-200 bg-white px-2 text-xs"
                >
                  <option>Pending</option>
                  <option>Partial</option>
                  <option>Paid</option>
                </select>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await fetch(`/api/finance?kind=bill&id=${b.id}`, {
                      method: "DELETE",
                    });
                    load();
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Immutable Payment History */}
      <section className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#641E32] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            Record Payment (Immutable Audit Trail)
          </h2>
          <Badge variant="emerald">Protected History</Badge>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/finance", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...payForm, kind: "payment" }),
            });
            setPayForm({
              title: "",
              vendorId: "",
              amount: 0,
              paymentDate: new Date().toISOString().slice(0, 10),
              paymentMethod: "UPI",
              paidBy: "",
              referenceNo: "",
            });
            load();
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
        >
          <Input
            required
            placeholder="Payment Title *"
            value={payForm.title}
            onChange={(e) => setPayForm({ ...payForm, title: e.target.value })}
          />
          <select
            value={payForm.vendorId}
            onChange={(e) =>
              setPayForm({ ...payForm, vendorId: e.target.value })
            }
            className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
          >
            <option value="">Optional: Link Vendor</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.vendorName}
              </option>
            ))}
          </select>
          <Input
            required
            type="number"
            placeholder="Amount (₹) *"
            value={payForm.amount || ""}
            onChange={(e) =>
              setPayForm({ ...payForm, amount: Number(e.target.value) || 0 })
            }
          />
          <Input
            type="date"
            value={payForm.paymentDate}
            onChange={(e) =>
              setPayForm({ ...payForm, paymentDate: e.target.value })
            }
          />
          <select
            value={payForm.paymentMethod}
            onChange={(e) =>
              setPayForm({ ...payForm, paymentMethod: e.target.value })
            }
            className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
          >
            <option>UPI</option>
            <option>Bank Transfer</option>
            <option>Cash</option>
            <option>Card</option>
          </select>
          <Input
            placeholder="UTR / Reference No"
            value={payForm.referenceNo}
            onChange={(e) =>
              setPayForm({ ...payForm, referenceNo: e.target.value })
            }
          />
          <Input
            placeholder="Paid By"
            value={payForm.paidBy}
            onChange={(e) => setPayForm({ ...payForm, paidBy: e.target.value })}
          />
          <Button type="submit" variant="primary">
            Record Payment
          </Button>
        </form>

        <div className="space-y-2">
          {payments.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/25 text-xs"
            >
              <div>
                <strong>{p.title}</strong> • {p.paymentDate} • {p.paymentMethod}{" "}
                {p.referenceNo ? `• Ref: ${p.referenceNo}` : ""} • Paid by{" "}
                {p.paidBy || "Admin"}
              </div>
              <span className="font-semibold text-emerald-700">
                ₹{p.amount.toLocaleString("en-IN")}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
