"use client";

import { jsPDF } from "jspdf";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/primitives";
import { triggerBlobDownload } from "@/lib/bulk/parsers";

const REPORTS = [
  { id: "guests", title: "1. Guest List Report", endpoint: "/api/guests" },
  { id: "rsvp", title: "2. RSVP Report", endpoint: "/api/rsvp" },
  { id: "vendors", title: "3. Vendor Report", endpoint: "/api/vendors" },
  { id: "events", title: "4. Event Report", endpoint: "/api/events" },
  { id: "expenses", title: "5. Expense Report", endpoint: "/api/finance" },
  { id: "payments", title: "6. Payment Report", endpoint: "/api/finance" },
  { id: "pending", title: "7. Pending Payment Report", endpoint: "/api/vendors" },
  { id: "tasks", title: "8. Task Completion Report", endpoint: "/api/tasks" },
  { id: "summary", title: "9. Overall Wedding Summary", endpoint: "/api/dashboard/summary" },
];

export default function ReportsPage() {
  const downloadReport = async (
    id: string,
    title: string,
    endpoint: string,
    format: "csv" | "pdf"
  ) => {
    const res = await fetch(endpoint);
    const data = await res.json();

    let rows: string[][] = [];
    if (id === "guests") {
      rows = [
        ["Name", "Phone", "Category", "Pax", "Invite Status", "RSVP"],
        ...(data.guests || []).map((g: Record<string, unknown>) => [
          String(g.fullName),
          String(g.phone),
          String(g.category),
          String(g.familyMembers),
          String(g.invitationStatus),
          String(g.rsvpStatus),
        ]),
      ];
    } else if (id === "rsvp") {
      rows = [
        ["Name", "Phone", "Attending", "Count", "Message"],
        ...(data.responses || []).map((r: Record<string, unknown>) => [
          String(r.guestName),
          String(r.phone),
          String(r.attending),
          String(r.attendeeCount),
          String(r.message),
        ]),
      ];
    } else if (id === "vendors" || id === "pending") {
      rows = [
        ["Vendor", "Category", "Phone", "Agreed", "Advance", "Pending", "Status"],
        ...(data.vendors || []).map((v: Record<string, unknown>) => {
          const total = Number(v.finalPrice || v.quotedPrice || 0);
          const adv = Number(v.advancePaid || 0);
          return [
            String(v.vendorName),
            String(v.category),
            String(v.phone),
            String(total),
            String(adv),
            String(Math.max(0, total - adv)),
            String(v.status),
          ];
        }),
      ];
    } else if (id === "events") {
      rows = [
        ["Event", "Category", "Date", "Venue", "Budget", "Status"],
        ...(data.events || []).map((e: Record<string, unknown>) => [
          String(e.name),
          String(e.category),
          String(e.eventDate),
          String(e.venue),
          String(e.budget),
          String(e.status),
        ]),
      ];
    } else if (id === "expenses") {
      rows = [
        ["Date", "Title", "Category", "Amount", "Method"],
        ...(data.expenses || []).map((e: Record<string, unknown>) => [
          String(e.expenseDate),
          String(e.title),
          String(e.category),
          String(e.amount),
          String(e.paymentMethod),
        ]),
      ];
    } else if (id === "payments") {
      rows = [
        ["Date", "Title", "Amount", "Method", "Reference"],
        ...(data.payments || []).map((p: Record<string, unknown>) => [
          String(p.paymentDate),
          String(p.title),
          String(p.amount),
          String(p.paymentMethod),
          String(p.referenceNo),
        ]),
      ];
    } else if (id === "tasks") {
      rows = [
        ["Task", "Assigned", "Due Date", "Priority", "Status"],
        ...(data.tasks || []).map((t: Record<string, unknown>) => [
          String(t.title),
          String(t.assignedPerson),
          String(t.dueDate),
          String(t.priority),
          String(t.status),
        ]),
      ];
    } else {
      const s = data.stats || {};
      rows = [
        ["Metric", "Value"],
        ["Total Guests", String(s.totalGuests ?? 0)],
        ["Total Pax", String(s.totalHeadcount ?? 0)],
        ["Total Events", String(s.totalEvents ?? 0)],
        ["Total Vendors", String(s.totalVendors ?? 0)],
        ["Total Budget (INR)", String(s.totalBudget ?? 0)],
        ["Total Expenses (INR)", String(s.totalExpenses ?? 0)],
        ["Pending Payments (INR)", String(s.pendingPayments ?? 0)],
        ["Completed Tasks", `${s.completedTasks ?? 0}/${s.totalTasks ?? 0}`],
      ];
    }

    if (format === "csv") {
      const csv =
        "\uFEFF" +
        rows
          .map((r) =>
            r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
          )
          .join("\n");
      triggerBlobDownload(
        new Blob([csv], { type: "text/csv;charset=utf-8;" }),
        `mohit-divya-${id}-report.csv`
      );
      return;
    }

    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`Mohit & Divya Wedding — ${title}`, 14, 18);
    doc.setFontSize(9);
    let y = 28;
    rows.forEach((r) => {
      if (y > 280) {
        doc.addPage();
        y = 18;
      }
      doc.text(r.join(" | "), 14, y);
      y += 6;
    });
    doc.save(`mohit-divya-${id}-report.pdf`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
          Wedding Reports &amp; Exports
        </h1>
        <p className="text-xs text-[#292020]/70">
          Download real-time CSV and PDF reports across all wedding modules
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORTS.map((r) => (
          <div
            key={r.id}
            className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-[#641E32]">{r.title}</h3>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={() => downloadReport(r.id, r.title, r.endpoint, "csv")}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                CSV
              </Button>
              <Button
                size="sm"
                variant="primary"
                className="flex-1"
                onClick={() => downloadReport(r.id, r.title, r.endpoint, "pdf")}
              >
                <FileText className="w-3.5 h-3.5" />
                PDF
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
