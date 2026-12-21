import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { ensureInitialWeddingData } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  await ensureInitialWeddingData();

  const [
    profile,
    guests,
    rsvps,
    events,
    vendors,
    expenses,
    payments,
    tasks,
    categoryBudgets,
    recentLogs,
  ] = await Promise.all([
    prisma.weddingProfile.findUnique({ where: { id: "main" } }),
    prisma.guest.findMany(),
    prisma.rsvpResponse.findMany(),
    prisma.weddingEvent.findMany({ orderBy: { eventDate: "asc" } }),
    prisma.vendor.findMany(),
    prisma.expense.findMany(),
    prisma.paymentRecord.findMany(),
    prisma.weddingTask.findMany({ orderBy: { dueDate: "asc" } }),
    prisma.categoryBudget.findMany(),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);

  const totalGuests = guests.length;
  const totalHeadcount = guests.reduce((acc, g) => acc + g.familyMembers, 0);
  const confirmedGuests = guests.filter(
    (g) => g.rsvpStatus === "Attending" || g.invitationStatus === "Confirmed"
  ).length;
  const pendingRsvps = guests.filter((g) => g.rsvpStatus === "Pending").length;

  const totalBudget = profile?.totalBudget ?? 1500000;
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);

  const vendorContractTotal = vendors.reduce(
    (sum, v) => sum + (v.finalPrice || v.quotedPrice || 0),
    0
  );
  const vendorAdvanceTotal = vendors.reduce((sum, v) => sum + v.advancePaid, 0);
  const pendingVendorPayments = Math.max(
    0,
    vendorContractTotal - vendorAdvanceTotal
  );

  const completedTasks = tasks.filter((t) => t.status === "Completed").length;
  const urgentTasks = tasks
    .filter((t) => t.status !== "Completed")
    .slice(0, 6);

  // Category expense breakdown
  const expenseByCategory: Record<string, number> = {};
  for (const e of expenses) {
    expenseByCategory[e.category] =
      (expenseByCategory[e.category] ?? 0) + e.amount;
  }

  return NextResponse.json({
    profile,
    stats: {
      totalGuests,
      totalHeadcount,
      confirmedGuests,
      pendingRsvps,
      rsvpSubmissions: rsvps.length,
      totalEvents: events.length,
      totalVendors: vendors.length,
      totalBudget,
      totalExpenses,
      totalPaid,
      pendingPayments: pendingVendorPayments,
      completedTasks,
      totalTasks: tasks.length,
    },
    charts: {
      expenseByCategory: Object.entries(expenseByCategory).map(
        ([category, amount]) => ({ category, amount })
      ),
      categoryBudgets,
      guestAttendance: {
        attending: guests.filter((g) => g.rsvpStatus === "Attending").length,
        notAttending: guests.filter((g) => g.rsvpStatus === "Not Attending")
          .length,
        maybe: guests.filter((g) => g.rsvpStatus === "Maybe").length,
        pending: pendingRsvps,
      },
      paymentStatus: {
        paid: vendorAdvanceTotal,
        pending: pendingVendorPayments,
      },
      taskCompletion: {
        completed: completedTasks,
        inProgress: tasks.filter((t) => t.status === "In Progress").length,
        pending: tasks.filter((t) => t.status === "Pending").length,
      },
    },
    upcomingEvents: events.slice(0, 5),
    urgentTasks,
    recentActivities: recentLogs,
  });
}
