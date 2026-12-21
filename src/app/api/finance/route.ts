import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import { requireAuth } from "@/lib/auth/session";
import { ensureInitialWeddingData } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";

function roundINR(n: unknown): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export async function GET() {
  const auth = await requireAuth({ module: "expenses", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  await ensureInitialWeddingData();

  const [profile, categoryBudgets, expenses, bills, payments, vendors] =
    await Promise.all([
      prisma.weddingProfile.findUnique({ where: { id: "main" } }),
      prisma.categoryBudget.findMany({ orderBy: { category: "asc" } }),
      prisma.expense.findMany({
        orderBy: { expenseDate: "desc" },
        include: {
          event: { select: { id: true, name: true } },
          vendor: { select: { id: true, vendorName: true } },
        },
      }),
      prisma.bill.findMany({
        orderBy: { billDate: "desc" },
        include: { vendor: { select: { id: true, vendorName: true } } },
      }),
      prisma.paymentRecord.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          vendor: { select: { id: true, vendorName: true } },
          bill: { select: { id: true, title: true } },
        },
      }),
      prisma.vendor.findMany({
        select: {
          id: true,
          vendorName: true,
          category: true,
          finalPrice: true,
          quotedPrice: true,
          advancePaid: true,
        },
      }),
    ]);

  return NextResponse.json({
    totalBudget: profile?.totalBudget ?? 1500000,
    categoryBudgets,
    expenses,
    bills,
    payments,
    vendors,
  });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "expenses", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const kind = String(body.kind || "expense");

  if (kind === "budget") {
    if (body.totalBudget !== undefined) {
      await prisma.weddingProfile.update({
        where: { id: "main" },
        data: { totalBudget: roundINR(body.totalBudget) },
      });
    }
    if (Array.isArray(body.categories)) {
      for (const item of body.categories) {
        if (!item.category) continue;
        await prisma.categoryBudget.upsert({
          where: { category: String(item.category) },
          update: { allocatedAmount: roundINR(item.allocatedAmount) },
          create: {
            category: String(item.category),
            allocatedAmount: roundINR(item.allocatedAmount),
          },
        });
      }
    }
    await recordAuditLog({
      user: auth.user,
      action: "UPDATE_BUDGET",
      entity: "CategoryBudget",
      details: "Updated wedding budget allocation",
    });
    return NextResponse.json({ success: true });
  }

  if (kind === "bill") {
    const title = String(body.title || "").trim();
    const amount = roundINR(body.amount);
    if (!title || amount <= 0) {
      return NextResponse.json(
        { error: "Bill title and positive amount are required." },
        { status: 400 }
      );
    }

    const bill = await prisma.bill.create({
      data: {
        title,
        vendorId: body.vendorId ? String(body.vendorId) : null,
        vendorName: String(body.vendorName || ""),
        billNumber: String(body.billNumber || ""),
        amount,
        billDate: String(body.billDate || new Date().toISOString().slice(0, 10)),
        dueDate: String(body.dueDate || ""),
        paymentStatus: String(body.paymentStatus || "Pending"),
        fileUrl: String(body.fileUrl || ""),
        notes: String(body.notes || ""),
      },
    });
    return NextResponse.json({ bill }, { status: 201 });
  }

  if (kind === "payment") {
    // Immutable payment record for audit trail
    const title = String(body.title || "").trim();
    const amount = roundINR(body.amount);
    if (!title || amount <= 0) {
      return NextResponse.json(
        { error: "Payment title and positive amount are required." },
        { status: 400 }
      );
    }

    const payment = await prisma.paymentRecord.create({
      data: {
        title,
        vendorId: body.vendorId ? String(body.vendorId) : null,
        billId: body.billId ? String(body.billId) : null,
        expenseId: body.expenseId ? String(body.expenseId) : null,
        amount,
        paymentDate: String(
          body.paymentDate || new Date().toISOString().slice(0, 10)
        ),
        paymentMethod: String(body.paymentMethod || "UPI"),
        paidBy: String(body.paidBy || auth.user.name),
        referenceNo: String(body.referenceNo || ""),
        notes: String(body.notes || ""),
      },
    });

    if (body.vendorId) {
      await prisma.vendor.update({
        where: { id: String(body.vendorId) },
        data: { advancePaid: { increment: amount } },
      });
    }

    await recordAuditLog({
      user: auth.user,
      action: "RECORD_PAYMENT",
      entity: "PaymentRecord",
      entityId: payment.id,
      details: `Recorded payment ₹${amount} for ${title}`,
    });

    return NextResponse.json({ payment }, { status: 201 });
  }

  // Default: Expense
  const title = String(body.title || "").trim();
  const amount = roundINR(body.amount);
  if (!title || amount <= 0) {
    return NextResponse.json(
      { error: "Expense title and positive amount are required." },
      { status: 400 }
    );
  }

  const expense = await prisma.expense.create({
    data: {
      title,
      category: String(body.category || "Other"),
      eventId: body.eventId ? String(body.eventId) : null,
      vendorId: body.vendorId ? String(body.vendorId) : null,
      amount,
      expenseDate: String(
        body.expenseDate || new Date().toISOString().slice(0, 10)
      ),
      paymentMethod: String(body.paymentMethod || "UPI"),
      paidBy: String(body.paidBy || auth.user.name),
      billNumber: String(body.billNumber || ""),
      description: String(body.description || ""),
      receiptUrl: String(body.receiptUrl || ""),
      notes: String(body.notes || ""),
    },
  });

  await recordAuditLog({
    user: auth.user,
    action: "CREATE_EXPENSE",
    entity: "Expense",
    entityId: expense.id,
    details: `Added expense ₹${amount} for ${title}`,
  });

  return NextResponse.json({ expense }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "expenses", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  if (body.kind === "bill" && body.id) {
    const bill = await prisma.bill.update({
      where: { id: String(body.id) },
      data: {
        paymentStatus:
          body.paymentStatus !== undefined ? String(body.paymentStatus) : undefined,
      },
    });
    return NextResponse.json({ bill });
  }

  return NextResponse.json(
    { error: "Unsupported update operation." },
    { status: 400 }
  );
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "expenses", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID required." }, { status: 400 });
  }

  if (kind === "payment") {
    return NextResponse.json(
      { error: "Historical payment records cannot be deleted (audit trail)." },
      { status: 403 }
    );
  }

  if (kind === "bill") {
    await prisma.bill.delete({ where: { id } });
  } else {
    await prisma.expense.delete({ where: { id } });
  }
  return NextResponse.json({ success: true });
}
