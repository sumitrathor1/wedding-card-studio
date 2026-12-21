"use client";

import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";

interface DashboardSummary {
  stats: {
    totalGuests: number;
    totalHeadcount: number;
    confirmedGuests: number;
    pendingRsvps: number;
    rsvpSubmissions: number;
    totalEvents: number;
    totalVendors: number;
    totalBudget: number;
    totalExpenses: number;
    totalPaid: number;
    pendingPayments: number;
    completedTasks: number;
    totalTasks: number;
  };
  charts: {
    expenseByCategory: Array<{ category: string; amount: number }>;
    guestAttendance: {
      attending: number;
      notAttending: number;
      maybe: number;
      pending: number;
    };
    paymentStatus: { paid: number; pending: number };
    taskCompletion: {
      completed: number;
      inProgress: number;
      pending: number;
    };
  };
  upcomingEvents: Array<{
    id: string;
    name: string;
    eventDate: string;
    venue: string;
    status: string;
  }>;
  urgentTasks: Array<{
    id: string;
    title: string;
    dueDate: string;
    priority: string;
    status: string;
  }>;
  recentActivities: Array<{
    id: string;
    userName: string;
    action: string;
    details: string;
    createdAt: string;
  }>;
}

const formatINR = (n: number) =>
  `₹${Math.round(n).toLocaleString("en-IN")}`;

export default function DashboardOverviewPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard/summary")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#641E32]">
        <Loader2 className="w-5 h-5 animate-spin" />
        Loading wedding overview...
      </div>
    );
  }

  const { stats, charts, upcomingEvents, urgentTasks, recentActivities } = data;
  const budgetUsedPct =
    stats.totalBudget > 0
      ? Math.min(100, Math.round((stats.totalExpenses / stats.totalBudget) * 100))
      : 0;
  const taskPct =
    stats.totalTasks > 0
      ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl sm:text-3xl font-semibold text-[#641E32]">
            Wedding Overview
          </h1>
          <p className="text-xs text-[#292020]/70">
            Real-time snapshot of Mohit Rathor &amp; Divya Rathor&apos;s wedding
            preparations
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/invitations"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#641E32] text-white text-xs font-medium hover:bg-[#451526]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Invitation Studio
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        {[
          {
            label: "Total Guests",
            value: `${stats.totalGuests} (${stats.totalHeadcount} pax)`,
            icon: Users,
            href: "/dashboard/guests",
          },
          {
            label: "Confirmed / Pending RSVP",
            value: `${stats.confirmedGuests} / ${stats.pendingRsvps}`,
            icon: CheckCircle2,
            href: "/dashboard/rsvp",
          },
          {
            label: "Events & Vendors",
            value: `${stats.totalEvents} Events • ${stats.totalVendors} Vendors`,
            icon: CalendarDays,
            href: "/dashboard/events",
          },
          {
            label: "Budget vs Expenses",
            value: `${formatINR(stats.totalExpenses)} / ${formatINR(stats.totalBudget)}`,
            icon: IndianRupee,
            href: "/dashboard/finance",
          },
          {
            label: "Pending Payments & Tasks",
            value: `${formatINR(stats.pendingPayments)} • ${stats.completedTasks}/${stats.totalTasks}`,
            icon: Briefcase,
            href: "/dashboard/tasks",
          },
        ].map(({ label, value, icon: Icon, href }) => (
          <Link
            key={label}
            href={href}
            className="rounded-2xl bg-white border border-[#D6B879]/35 p-4 hover:border-[#641E32] transition-colors space-y-2 shadow-2xs"
          >
            <div className="flex items-center justify-between text-[#641E32]">
              <span className="text-[11px] font-medium text-[#292020]/70">
                {label}
              </span>
              <Icon className="w-4 h-4 shrink-0" />
            </div>
            <p className="text-sm sm:text-base font-semibold text-[#292020] truncate">
              {value}
            </p>
          </Link>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Budget vs Expenses */}
        <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#641E32]">
            Budget vs Expenses
          </h2>
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span>Spent: {formatINR(stats.totalExpenses)}</span>
              <span className="font-semibold">{budgetUsedPct}%</span>
            </div>
            <div className="w-full h-3 rounded-full bg-[#F5EDE2] overflow-hidden">
              <div
                className="h-full bg-[#641E32] rounded-full transition-all"
                style={{ width: `${budgetUsedPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#292020]/65">
              Total Budget: {formatINR(stats.totalBudget)} • Paid:{" "}
              {formatINR(stats.totalPaid)}
            </p>
          </div>

          <div className="pt-2 border-t border-[#F5EDE2] space-y-1.5">
            <p className="text-xs font-semibold text-[#292020]">
              Expense Categories
            </p>
            {charts.expenseByCategory.length === 0 ? (
              <p className="text-xs text-zinc-400">No expenses recorded yet.</p>
            ) : (
              charts.expenseByCategory.slice(0, 5).map((c) => (
                <div
                  key={c.category}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="text-[#292020]/80">{c.category}</span>
                  <span className="font-medium">{formatINR(c.amount)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Guest Attendance & Payment Status */}
        <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#641E32]">
            Guest Attendance &amp; Payments
          </h2>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-900">
              <p className="text-[11px]">Attending</p>
              <p className="text-lg font-semibold">
                {charts.guestAttendance.attending}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-900">
              <p className="text-[11px]">Pending</p>
              <p className="text-lg font-semibold">
                {charts.guestAttendance.pending}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-900">
              <p className="text-[11px]">Maybe</p>
              <p className="text-lg font-semibold">
                {charts.guestAttendance.maybe}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-900">
              <p className="text-[11px]">Not Attending</p>
              <p className="text-lg font-semibold">
                {charts.guestAttendance.notAttending}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-[#F5EDE2] space-y-1 text-xs">
            <div className="flex justify-between">
              <span>Vendor Advance Paid</span>
              <span className="font-semibold text-emerald-700">
                {formatINR(charts.paymentStatus.paid)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Pending Vendor Balance</span>
              <span className="font-semibold text-rose-700">
                {formatINR(charts.paymentStatus.pending)}
              </span>
            </div>
          </div>
        </div>

        {/* Task Completion */}
        <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#641E32]">
            Task Completion ({taskPct}%)
          </h2>
          <div className="w-full h-3 rounded-full bg-[#F5EDE2] overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all"
              style={{ width: `${taskPct}%` }}
            />
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span>Completed</span>
              <span className="font-semibold text-emerald-700">
                {charts.taskCompletion.completed}
              </span>
            </div>
            <div className="flex justify-between">
              <span>In Progress</span>
              <span className="font-semibold text-amber-700">
                {charts.taskCompletion.inProgress}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Pending</span>
              <span className="font-semibold text-zinc-700">
                {charts.taskCompletion.pending}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Events, Urgent Tasks, Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#641E32]">
              Upcoming Events
            </h2>
            <Link
              href="/dashboard/events"
              className="text-xs text-[#641E32] underline"
            >
              Manage
            </Link>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-zinc-400 py-3">
              No events added yet. Create Haldi, Mehendi, Sangeet, and Wedding
              events.
            </p>
          ) : (
            <div className="space-y-2">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-2.5 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/25 text-xs"
                >
                  <p className="font-semibold text-[#292020]">{ev.name}</p>
                  <p className="text-[11px] text-[#292020]/70">
                    {ev.eventDate} {ev.venue ? `• ${ev.venue}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#641E32]">
              Pending &amp; Urgent Tasks
            </h2>
            <Link
              href="/dashboard/tasks"
              className="text-xs text-[#641E32] underline"
            >
              Checklist
            </Link>
          </div>
          <div className="space-y-2">
            {urgentTasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/25 text-xs"
              >
                <span className="truncate font-medium">{t.title}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#D6B879]/40 shrink-0">
                  {t.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#641E32]">
            Recent Activities
          </h2>
          {recentActivities.length === 0 ? (
            <p className="text-xs text-zinc-400 py-3">No activities yet.</p>
          ) : (
            <div className="space-y-2">
              {recentActivities.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-2 text-xs border-b border-[#F5EDE2] pb-2 last:border-0"
                >
                  <Clock className="w-3.5 h-3.5 text-[#641E32] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-medium text-[#292020] truncate">
                      {log.details || log.action}
                    </p>
                    <p className="text-[10px] text-zinc-400">
                      {log.userName} •{" "}
                      {new Date(log.createdAt).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
