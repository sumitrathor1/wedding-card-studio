import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import { requireAuth } from "@/lib/auth/session";
import { ensureInitialWeddingData } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";
import { serializeExtraPhones } from "@/lib/validation/phone";

function roundINR(n: unknown): number {
  const num = Number(n);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

function deriveBillStatus(finalAmount: number, amountPaid: number): string {
  if (finalAmount > 0 && amountPaid >= finalAmount) return "Paid";
  if (amountPaid > 0) return "Partial";
  return "Pending";
}

export async function GET() {
  const auth = await requireAuth({ module: "expenses", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  await ensureInitialWeddingData();

  const [profile, categoryBudgets, expenses, bills, payments, vendors, events] =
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
        include: {
          vendor: { select: { id: true, vendorName: true, phone: true } },
          event: { select: { id: true, name: true } },
          payments: { orderBy: { createdAt: "desc" } },
        },
      }),
      prisma.paymentRecord.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          vendor: { select: { id: true, vendorName: true } },
          bill: { select: { id: true, title: true, billNumber: true } },
        },
      }),
      prisma.vendor.findMany({
        select: {
          id: true,
          bookingCode: true,
          vendorName: true,
          phone: true,
          category: true,
          finalPrice: true,
          quotedPrice: true,
          advancePaid: true,
        },
      }),
      prisma.weddingEvent.findMany({
        orderBy: { eventDate: "asc" },
        select: { id: true, name: true },
      }),
    ]);

  return NextResponse.json({
    totalBudget: profile?.totalBudget ?? 1500000,
    categoryBudgets,
    expenses,
    bills,
    payments,
    vendors,
    events,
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

  if (kind === "bulk_bills" && Array.isArray(body.bills)) {
    const validBills: Array<{
      title: string;
      billNumber: string;
      vendorName: string;
      vendorPhone: string;
      amount: number;
      taxAmount: number;
      discount: number;
      finalAmount: number;
      amountPaid: number;
      billDate: string;
      dueDate: string;
      paymentMethod: string;
      paymentStatus: string;
      notes: string;
    }> = [];

    for (const row of body.bills) {
      const title = String(row.title || "").trim();
      const amount = roundINR(row.amount);
      if (!title || amount <= 0) continue;
      const taxAmount = roundINR(row.taxAmount);
      const discount = roundINR(row.discount);
      const finalAmount = Math.max(0, roundINR(amount + taxAmount - discount));
      const amountPaid = Math.min(finalAmount, roundINR(row.amountPaid));
      validBills.push({
        title,
        billNumber: String(row.billNumber || ""),
        vendorName: String(row.vendorName || ""),
        vendorPhone: String(row.vendorPhone || ""),
        amount,
        taxAmount,
        discount,
        finalAmount,
        amountPaid,
        billDate: String(row.billDate || new Date().toISOString().slice(0, 10)),
        dueDate: String(row.dueDate || ""),
        paymentMethod: String(row.paymentMethod || "UPI"),
        paymentStatus: deriveBillStatus(finalAmount, amountPaid),
        notes: String(row.notes || ""),
      });
    }

    if (validBills.length === 0) {
      return NextResponse.json(
        { error: "No valid bills found in import." },
        { status: 400 }
      );
    }

    await prisma.$transaction(
      validBills.map((data) => prisma.bill.create({ data }))
    );

    return NextResponse.json(
      { importedCount: validBills.length },
      { status: 201 }
    );
  }

  if (kind === "bill") {
    const title = String(body.title || "").trim();
    const amount = roundINR(body.amount);
    const taxAmount = roundINR(body.taxAmount);
    const discount = roundINR(body.discount);
    const finalAmount = Math.max(0, roundINR(amount + taxAmount - discount));
    const amountPaid = roundINR(body.amountPaid);

    if (!title || amount <= 0) {
      return NextResponse.json(
        { error: "Bill title and positive bill amount are required." },
        { status: 400 }
      );
    }

    if (amountPaid > finalAmount) {
      return NextResponse.json(
        { error: "Amount paid cannot exceed final bill amount." },
        { status: 400 }
      );
    }

    const bill = await prisma.bill.create({
      data: {
        title,
        vendorId: body.vendorId ? String(body.vendorId) : null,
        vendorName: String(body.vendorName || ""),
        vendorPhone: String(body.vendorPhone || ""),
        extraPhones: serializeExtraPhones(body.extraPhones),
        personName: String(body.personName || ""),
        bookingRef: String(body.bookingRef || ""),
        eventId: body.eventId ? String(body.eventId) : null,
        billNumber:
          String(body.billNumber || "").trim() ||
          `BILL-${Math.floor(1000 + Math.random() * 9000)}`,
        amount,
        taxAmount,
        discount,
        finalAmount,
        amountPaid,
        billDate: String(body.billDate || new Date().toISOString().slice(0, 10)),
        dueDate: String(body.dueDate || ""),
        paymentMethod: String(body.paymentMethod || "UPI"),
        paymentStatus:
          String(body.paymentStatus || "") ||
          deriveBillStatus(finalAmount, amountPaid),
        description: String(body.description || ""),
        fileUrl: String(body.fileUrl || ""),
        pdfUrl: String(body.pdfUrl || ""),
        notes: String(body.notes || ""),
      },
    });

    await recordAuditLog({
      user: auth.user,
      action: "CREATE_BILL",
      entity: "Bill",
      entityId: bill.id,
      details: `Created bill ${bill.billNumber}: ${bill.title} (₹${finalAmount})`,
    });

    return NextResponse.json({ bill }, { status: 201 });
  }

  if (kind === "payment") {
    const title = String(body.title || "").trim();
    const amount = roundINR(body.amount);
    if (!title || amount <= 0) {
      return NextResponse.json(
        { error: "Payment title and positive amount are required." },
        { status: 400 }
      );
    }

    const billId = body.billId ? String(body.billId) : null;
    const vendorId = body.vendorId ? String(body.vendorId) : null;

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.paymentRecord.create({
        data: {
          title,
          vendorId,
          billId,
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

      if (vendorId) {
        const v = await tx.vendor.findUnique({ where: { id: vendorId } });
        if (v) {
          const newAdv = roundINR(v.advancePaid + amount);
          const total = v.finalPrice || v.quotedPrice;
          await tx.vendor.update({
            where: { id: vendorId },
            data: {
              advancePaid: newAdv,
              paymentStatus:
                total > 0 && newAdv >= total
                  ? "Paid"
                  : newAdv > 0
                  ? "Partial"
                  : "Pending",
            },
          });
        }
      }

      if (billId) {
        const b = await tx.bill.findUnique({ where: { id: billId } });
        if (b) {
          const billTotal = b.finalAmount > 0 ? b.finalAmount : b.amount;
          const newPaid = roundINR(b.amountPaid + amount);
          await tx.bill.update({
            where: { id: billId },
            data: {
              amountPaid: newPaid,
              paymentStatus: deriveBillStatus(billTotal, newPaid),
            },
          });
        }
      }

      return payment;
    });

    await recordAuditLog({
      user: auth.user,
      action: "RECORD_PAYMENT",
      entity: "PaymentRecord",
      entityId: result.id,
      details: `Recorded payment ₹${amount} for ${title}`,
    });

    return NextResponse.json({ payment: result }, { status: 201 });
  }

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
    const existing = await prisma.bill.findUnique({
      where: { id: String(body.id) },
    });
    if (!existing) {
      return NextResponse.json({ error: "Bill not found." }, { status: 404 });
    }

    const amount =
      body.amount !== undefined ? roundINR(body.amount) : existing.amount;
    const taxAmount =
      body.taxAmount !== undefined
        ? roundINR(body.taxAmount)
        : existing.taxAmount;
    const discount =
      body.discount !== undefined ? roundINR(body.discount) : existing.discount;
    const finalAmount = Math.max(0, roundINR(amount + taxAmount - discount));
    const amountPaid =
      body.amountPaid !== undefined
        ? roundINR(body.amountPaid)
        : existing.amountPaid;

    const bill = await prisma.bill.update({
      where: { id: String(body.id) },
      data: {
        title: body.title !== undefined ? String(body.title).trim() : undefined,
        billNumber:
          body.billNumber !== undefined ? String(body.billNumber) : undefined,
        vendorId:
          body.vendorId !== undefined
            ? body.vendorId
              ? String(body.vendorId)
              : null
            : undefined,
        vendorName:
          body.vendorName !== undefined ? String(body.vendorName) : undefined,
        vendorPhone:
          body.vendorPhone !== undefined ? String(body.vendorPhone) : undefined,
        extraPhones:
          body.extraPhones !== undefined
            ? serializeExtraPhones(body.extraPhones)
            : undefined,
        personName:
          body.personName !== undefined ? String(body.personName) : undefined,
        bookingRef:
          body.bookingRef !== undefined ? String(body.bookingRef) : undefined,
        eventId:
          body.eventId !== undefined
            ? body.eventId
              ? String(body.eventId)
              : null
            : undefined,
        amount,
        taxAmount,
        discount,
        finalAmount,
        amountPaid,
        billDate:
          body.billDate !== undefined ? String(body.billDate) : undefined,
        dueDate: body.dueDate !== undefined ? String(body.dueDate) : undefined,
        paymentMethod:
          body.paymentMethod !== undefined
            ? String(body.paymentMethod)
            : undefined,
        paymentStatus:
          body.paymentStatus !== undefined
            ? String(body.paymentStatus)
            : deriveBillStatus(finalAmount, amountPaid),
        description:
          body.description !== undefined ? String(body.description) : undefined,
        fileUrl: body.fileUrl !== undefined ? String(body.fileUrl) : undefined,
        pdfUrl: body.pdfUrl !== undefined ? String(body.pdfUrl) : undefined,
        notes: body.notes !== undefined ? String(body.notes) : undefined,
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
  const bulkIds = searchParams.get("bulkIds");

  if (kind === "payment") {
    return NextResponse.json(
      { error: "Historical payment records cannot be deleted (audit trail)." },
      { status: 403 }
    );
  }

  if (kind === "bill" && bulkIds) {
    const ids = bulkIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.length > 0) {
      await prisma.bill.deleteMany({ where: { id: { in: ids } } });
    }
    return NextResponse.json({ success: true });
  }

  if (!id) {
    return NextResponse.json({ error: "ID required." }, { status: 400 });
  }

  if (kind === "bill") {
    await prisma.bill.delete({ where: { id } });
  } else {
    await prisma.expense.delete({ where: { id } });
  }
  return NextResponse.json({ success: true });
}
