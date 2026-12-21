"use client";

import { jsPDF } from "jspdf";
import { Download, FileText, Plus, Save, Trash2, Upload } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Badge, Button, Input } from "@/components/ui/primitives";
import { triggerBlobDownload } from "@/lib/bulk/parsers";

interface FinanceData {
  totalBudget: number;
  categoryBudgets: Array<{ id: string; category: string; allocatedAmount: number }>;
  expenses: Array<{
    id: string;
    title: string;
    category: string;
    amount: number;
    expenseDate: string;
    paymentMethod: string;
    paidBy: string;
    billNumber: string;
    receiptUrl: string;
  }>;
  payments: Array<{ id: string; amount: number }>;
  vendors: Array<{
    id: string;
    vendorName: string;
    finalPrice: number;
    quotedPrice: number;
    advancePaid: number;
  }>;
}

const fmt = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export default function FinancePage() {
  const [data, setData] = useState<FinanceData | null>(null);
  const [totalBudget, setTotalBudget] = useState(1500000);
  const [catBudgets, setCatBudgets] = useState<
    Array<{ category: string; allocatedAmount: number }>
  >([]);
  const [expForm, setExpForm] = useState({
    title: "",
    category: "Venue",
    amount: 0,
    expenseDate: new Date().toISOString().slice(0, 10),
    paymentMethod: "UPI",
    paidBy: "",
    billNumber: "",
    receiptUrl: "",
  });

  const load = async () => {
    const res = await fetch("/api/finance");
    const d = await res.json();
    if (res.ok) {
      setData(d);
      setTotalBudget(d.totalBudget || 1500000);
      setCatBudgets(d.categoryBudgets || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/finance")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!active || !ok) return;
        setData(d);
        setTotalBudget(d.totalBudget || 1500000);
        setCatBudgets(d.categoryBudgets || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalExpenses =
    data?.expenses.reduce((s, e) => s + e.amount, 0) ?? 0;
  const totalPaid = data?.payments.reduce((s, p) => s + p.amount, 0) ?? 0;
  const pendingVendor =
    data?.vendors.reduce(
      (s, v) => s + Math.max(0, (v.finalPrice || v.quotedPrice) - v.advancePaid),
      0
    ) ?? 0;
  const availableBudget = totalBudget - totalExpenses;

  const handleSaveBudget = async () => {
    await fetch("/api/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "budget",
        totalBudget,
        categories: catBudgets,
      }),
    });
    load();
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...expForm, kind: "expense" }),
    });
    if (res.ok) {
      setExpForm({
        title: "",
        category: "Venue",
        amount: 0,
        expenseDate: new Date().toISOString().slice(0, 10),
        paymentMethod: "UPI",
        paidBy: "",
        billNumber: "",
        receiptUrl: "",
      });
      load();
    }
  };

  const exportExpensesCsv = () => {
    if (!data) return;
    const header = ["Date", "Title", "Category", "Amount (INR)", "Method", "Paid By", "Bill No"];
    const rows = data.expenses.map((e) =>
      [e.expenseDate, e.title, e.category, String(e.amount), e.paymentMethod, e.paidBy, e.billNumber]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    triggerBlobDownload(
      new Blob(["\uFEFF" + [header.join(","), ...rows].join("\n")], {
        type: "text/csv;charset=utf-8;",
      }),
      "mohit-divya-expenses.csv"
    );
  };

  const exportExpensesPdf = () => {
    if (!data) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Mohit & Divya Wedding — Expense Report", 14, 18);
    doc.setFontSize(10);
    doc.text(
      `Total Budget: INR ${totalBudget} | Total Expenses: INR ${totalExpenses} | Available: INR ${availableBudget}`,
      14,
      26
    );
    let y = 36;
    data.expenses.forEach((e, idx) => {
      if (y > 275) {
        doc.addPage();
        y = 18;
      }
      doc.text(
        `${idx + 1}. [${e.expenseDate}] ${e.title} (${e.category}) — INR ${e.amount} (${e.paymentMethod})`,
        14,
        y
      );
      y += 7;
    });
    doc.save("mohit-divya-expense-report.pdf");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Budget &amp; Expense Management
          </h1>
          <p className="text-xs text-[#292020]/70">
            Track category budgets, expenses, receipts, and available balance
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportExpensesCsv}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button variant="primary" size="sm" onClick={exportExpensesPdf}>
            <FileText className="w-3.5 h-3.5" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: "Total Budget", val: fmt(totalBudget) },
          { label: "Total Expenses", val: fmt(totalExpenses) },
          { label: "Recorded Payments", val: fmt(totalPaid) },
          { label: "Pending Vendor Dues", val: fmt(pendingVendor) },
          { label: "Available Budget", val: fmt(availableBudget) },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl bg-white border border-[#D6B879]/35 p-4"
          >
            <p className="text-[11px] text-zinc-500">{k.label}</p>
            <p className="text-base font-semibold text-[#641E32] mt-1">
              {k.val}
            </p>
          </div>
        ))}
      </div>

      {/* Budget Allocation */}
      <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#641E32]">
            Overall &amp; Category-Wise Budget (₹)
          </h2>
          <Button size="sm" variant="primary" onClick={handleSaveBudget}>
            <Save className="w-3.5 h-3.5" />
            Save Budget
          </Button>
        </div>

        <div className="max-w-xs">
          <label className="text-xs font-semibold block mb-1">
            Total Wedding Budget (₹)
          </label>
          <Input
            type="number"
            value={totalBudget}
            onChange={(e) => setTotalBudget(Number(e.target.value) || 0)}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {catBudgets.map((cb, idx) => (
            <div key={cb.category}>
              <label className="text-[11px] text-zinc-600 block mb-0.5">
                {cb.category}
              </label>
              <Input
                type="number"
                value={cb.allocatedAmount || ""}
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  setCatBudgets((prev) =>
                    prev.map((x, i) =>
                      i === idx ? { ...x, allocatedAmount: val } : x
                    )
                  );
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Add Expense */}
      <form
        onSubmit={handleAddExpense}
        className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3"
      >
        <h2 className="text-sm font-semibold text-[#641E32]">Add Expense</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <Input
            required
            placeholder="Expense Title *"
            value={expForm.title}
            onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
          />
          <select
            value={expForm.category}
            onChange={(e) =>
              setExpForm({ ...expForm, category: e.target.value })
            }
            className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
          >
            {catBudgets.map((c) => (
              <option key={c.category}>{c.category}</option>
            ))}
          </select>
          <Input
            required
            type="number"
            placeholder="Amount (₹) *"
            value={expForm.amount || ""}
            onChange={(e) =>
              setExpForm({ ...expForm, amount: Number(e.target.value) || 0 })
            }
          />
          <Input
            type="date"
            value={expForm.expenseDate}
            onChange={(e) =>
              setExpForm({ ...expForm, expenseDate: e.target.value })
            }
          />
          <select
            value={expForm.paymentMethod}
            onChange={(e) =>
              setExpForm({ ...expForm, paymentMethod: e.target.value })
            }
            className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
          >
            <option>UPI</option>
            <option>Cash</option>
            <option>Bank Transfer</option>
            <option>Card</option>
            <option>Cheque</option>
          </select>
          <Input
            placeholder="Paid By"
            value={expForm.paidBy}
            onChange={(e) => setExpForm({ ...expForm, paidBy: e.target.value })}
          />
          <Input
            placeholder="Bill Number"
            value={expForm.billNumber}
            onChange={(e) =>
              setExpForm({ ...expForm, billNumber: e.target.value })
            }
          />
          <label className="inline-flex items-center justify-center gap-1.5 h-9 rounded-lg border border-zinc-200 text-xs cursor-pointer hover:bg-zinc-50">
            <Upload className="w-3.5 h-3.5" />
            {expForm.receiptUrl ? "Receipt Attached" : "Upload Receipt"}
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
                  setExpForm((prev) => ({ ...prev, receiptUrl: d.url }));
              }}
            />
          </label>
        </div>
        <Button type="submit" variant="primary">
          <Plus className="w-3.5 h-3.5" />
          Add Expense
        </Button>
      </form>

      {/* Expense List */}
      <div className="rounded-2xl bg-white border border-[#D6B879]/35 overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-[#F5EDE2] text-[#641E32]">
            <tr>
              <th className="p-3 text-left">Date</th>
              <th className="p-3 text-left">Title</th>
              <th className="p-3 text-left">Category</th>
              <th className="p-3 text-left">Method / Paid By</th>
              <th className="p-3 text-right">Amount</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {data?.expenses.map((e) => (
              <tr key={e.id}>
                <td className="p-3">{e.expenseDate}</td>
                <td className="p-3 font-medium">
                  {e.title}{" "}
                  {e.receiptUrl && (
                    <a
                      href={e.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#641E32] underline ml-1"
                    >
                      Receipt
                    </a>
                  )}
                </td>
                <td className="p-3">
                  <Badge variant="neutral">{e.category}</Badge>
                </td>
                <td className="p-3">
                  {e.paymentMethod} {e.paidBy ? `• ${e.paidBy}` : ""}
                </td>
                <td className="p-3 text-right font-semibold">
                  {fmt(e.amount)}
                </td>
                <td className="p-3 text-right">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={async () => {
                      await fetch(`/api/finance?kind=expense&id=${e.id}`, {
                        method: "DELETE",
                      });
                      load();
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-600" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
