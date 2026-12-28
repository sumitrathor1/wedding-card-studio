"use client";

import {
  Briefcase,
  CalendarDays,
  Clock,
  IndianRupee,
  Loader2,
  Receipt,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";

interface DashboardSummary {
  stats: {
    totalEvents: number;
    totalVendors: number;
    totalBudget: number;
    totalExpenses: number;
    totalPaid: number;
    pendingPayments: number;
  };
  charts: {
    paymentStatus: { paid: number; pending: number };
  };
  upcomingEvents: Array<{
    id: string;
    name: string;
    eventDate: string;
    venue: string;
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

  const { stats, charts, upcomingEvents, recentActivities } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl sm:text-3xl font-semibold text-[#641E32]">
            Wedding Overview
          </h1>
          <p className="text-xs text-[#292020]/70">
            Mohit Rathor &amp; Divya Rathor — Bookings, Events &amp; Invitations
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/bookings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D6B879]/50 text-[#641E32] text-xs font-medium hover:bg-[#F5EDE2]"
          >
            <Receipt className="w-3.5 h-3.5" />
            Bookings &amp; Bills
          </Link>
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: "Total Bookings",
            value: `${stats.totalVendors} Entries`,
            icon: Briefcase,
            href: "/dashboard/bookings",
          },
          {
            label: "Advance Paid",
            value: formatINR(charts.paymentStatus.paid),
            icon: IndianRupee,
            href: "/dashboard/bookings",
          },
          {
            label: "Pending Balance",
            value: formatINR(stats.pendingPayments),
            icon: Receipt,
            href: "/dashboard/bookings",
          },
          {
            label: "Wedding Events",
            value: `${stats.totalEvents} Events`,
            icon: CalendarDays,
            href: "/dashboard/events",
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

      {/* Upcoming Events & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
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
