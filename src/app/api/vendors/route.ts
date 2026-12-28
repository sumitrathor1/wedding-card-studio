import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import {
  normalizeIndianPhone,
  requireAuth,
  validateIndianPhone,
} from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { serializeExtraPhones } from "@/lib/validation/phone";

function nonNeg(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

function computePaymentStatus(total: number, paid: number): string {
  if (total > 0 && paid >= total) return "Paid";
  if (paid > 0) return "Partial";
  return "Pending";
}

export async function GET() {
  const auth = await requireAuth({ module: "vendors", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  const [vendors, events] = await Promise.all([
    prisma.vendor.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        event: { select: { id: true, name: true, category: true } },
        bills: {
          select: {
            id: true,
            title: true,
            finalAmount: true,
            amount: true,
            paymentStatus: true,
          },
        },
        payments: { orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.weddingEvent.findMany({
      orderBy: { eventDate: "asc" },
      select: { id: true, name: true, category: true },
    }),
  ]);

  return NextResponse.json({ vendors, events });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "vendors", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();

  if (Array.isArray(body.bulkContacts)) {
    const incoming = body.bulkContacts as Array<{
      name?: string;
      phone?: string;
      category?: string;
      eventId?: string;
      notes?: string;
    }>;

    const existing = await prisma.vendor.findMany({
      select: { phone: true },
    });
    const existingPhones = new Set(
      existing.map((v) => normalizeIndianPhone(v.phone)).filter(Boolean)
    );
    const batchSeen = new Set<string>();

    const toCreate: Array<{
      bookingCode: string;
      vendorName: string;
      personName: string;
      phone: string;
      category: string;
      eventId: string | null;
      notes: string;
      status: string;
      bookingDate: string;
    }> = [];

    const failedRows: Array<{ name: string; phone: string; reason: string }> = [];
    const today = new Date().toISOString().slice(0, 10);

    for (let i = 0; i < incoming.length; i++) {
      const row = incoming[i];
      const name = String(row.name || "").trim();
      const rawPhone = String(row.phone || "").trim();
      const validPhone = validateIndianPhone(rawPhone);

      if (!name || name.length < 2) {
        failedRows.push({
          name,
          phone: rawPhone,
          reason: "Name is required (min 2 chars)",
        });
        continue;
      }
      if (!validPhone) {
        failedRows.push({
          name,
          phone: rawPhone,
          reason: "Invalid 10-digit Indian mobile number",
        });
        continue;
      }
      if (existingPhones.has(validPhone) || batchSeen.has(validPhone)) {
        failedRows.push({
          name,
          phone: validPhone,
          reason: "Duplicate phone number",
        });
        continue;
      }

      batchSeen.add(validPhone);
      toCreate.push({
        bookingCode: `BK-${Date.now().toString().slice(-4)}-${i + 1}`,
        vendorName: name,
        personName: name,
        phone: validPhone,
        category: String(row.category || body.defaultCategory || "Other"),
        eventId: row.eventId || body.defaultEventId || null,
        notes: String(row.notes || ""),
        status: "Contacted",
        bookingDate: today,
      });
    }

    if (toCreate.length > 0) {
      await prisma.$transaction(
        toCreate.map((data) => prisma.vendor.create({ data }))
      );

      await recordAuditLog({
        user: auth.user,
        action: "BULK_ADD_CONTACTS",
        entity: "Vendor",
        details: `Bulk added ${toCreate.length} contacts (${failedRows.length} skipped/failed)`,
      });
    }

    return NextResponse.json(
      {
        savedCount: toCreate.length,
        failedCount: failedRows.length,
        failedRows,
      },
      { status: 201 }
    );
  }

  const vendorName = String(body.vendorName || "").trim();
  const rawPhone = String(body.phone || "").trim();
  if (!vendorName) {
    return NextResponse.json(
      { error: "Booking title / vendor name is required." },
      { status: 400 }
    );
  }
  if (!rawPhone) {
    return NextResponse.json(
      { error: "Phone number is required." },
      { status: 400 }
    );
  }

  const total = nonNeg(body.finalPrice ?? body.quotedPrice);
  const advance = nonNeg(body.advancePaid);
  if (advance > total && total > 0) {
    return NextResponse.json(
      { error: "Advance amount cannot exceed total booking amount." },
      { status: 400 }
    );
  }

  const bookingCode =
    String(body.bookingCode || "").trim() ||
    `BK-${Math.floor(1000 + Math.random() * 9000)}`;

  const vendor = await prisma.vendor.create({
    data: {
      bookingCode,
      vendorName,
      personName: String(body.personName || vendorName).trim(),
      businessName: String(body.businessName || ""),
      phone: normalizeIndianPhone(rawPhone) || rawPhone,
      alternatePhone: String(body.alternatePhone || ""),
      address: String(body.address || ""),
      venue: String(body.venue || ""),
      category: String(body.category || "Other"),
      contactPerson: String(body.contactPerson || ""),
      quotedPrice: nonNeg(body.quotedPrice ?? total),
      finalPrice: total,
      advancePaid: advance,
      paymentMethod: String(body.paymentMethod || "UPI"),
      paymentStatus:
        String(body.paymentStatus || "") || computePaymentStatus(total, advance),
      bookingDate: String(
        body.bookingDate || new Date().toISOString().slice(0, 10)
      ),
      serviceDate: String(body.serviceDate || ""),
      responsiblePerson: String(body.responsiblePerson || ""),
      referenceNo: String(body.referenceNo || ""),
      description: String(body.description || ""),
      contractDetails: String(body.contractDetails || ""),
      notes: String(body.notes || ""),
      status: String(body.status || "Booked"),
      attachmentUrl: String(body.attachmentUrl || ""),
      extraPhones: serializeExtraPhones(body.extraPhones),
      eventId: body.eventId ? String(body.eventId) : null,
    },
    include: {
      event: { select: { id: true, name: true, category: true } },
    },
  });

  await recordAuditLog({
    user: auth.user,
    action: "CREATE_BOOKING",
    entity: "Vendor",
    entityId: vendor.id,
    details: `Created booking ${vendor.bookingCode}: ${vendor.vendorName}`,
  });

  return NextResponse.json({ vendor }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "vendors", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();

  if (Array.isArray(body.bulkIds) && body.status) {
    const ids = body.bulkIds.map(String);
    await prisma.vendor.updateMany({
      where: { id: { in: ids } },
      data: { status: String(body.status) },
    });
    return NextResponse.json({ updatedCount: ids.length });
  }

  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Booking ID required." }, { status: 400 });
  }

  const existing = await prisma.vendor.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }

  const nextTotal =
    body.finalPrice !== undefined ? nonNeg(body.finalPrice) : existing.finalPrice;
  const nextAdv =
    body.advancePaid !== undefined
      ? nonNeg(body.advancePaid)
      : existing.advancePaid;

  const vendor = await prisma.vendor.update({
    where: { id },
    data: {
      vendorName:
        body.vendorName !== undefined ? String(body.vendorName).trim() : undefined,
      personName:
        body.personName !== undefined ? String(body.personName).trim() : undefined,
      businessName:
        body.businessName !== undefined ? String(body.businessName) : undefined,
      phone:
        body.phone !== undefined
          ? normalizeIndianPhone(String(body.phone)) || String(body.phone).trim()
          : undefined,
      alternatePhone:
        body.alternatePhone !== undefined ? String(body.alternatePhone) : undefined,
      extraPhones:
        body.extraPhones !== undefined
          ? serializeExtraPhones(body.extraPhones)
          : undefined,
      address: body.address !== undefined ? String(body.address) : undefined,
      venue: body.venue !== undefined ? String(body.venue) : undefined,
      category: body.category !== undefined ? String(body.category) : undefined,
      contactPerson:
        body.contactPerson !== undefined ? String(body.contactPerson) : undefined,
      quotedPrice:
        body.quotedPrice !== undefined ? nonNeg(body.quotedPrice) : undefined,
      finalPrice: body.finalPrice !== undefined ? nextTotal : undefined,
      advancePaid: body.advancePaid !== undefined ? nextAdv : undefined,
      paymentMethod:
        body.paymentMethod !== undefined ? String(body.paymentMethod) : undefined,
      paymentStatus:
        body.paymentStatus !== undefined
          ? String(body.paymentStatus)
          : computePaymentStatus(nextTotal, nextAdv),
      bookingDate:
        body.bookingDate !== undefined ? String(body.bookingDate) : undefined,
      serviceDate:
        body.serviceDate !== undefined ? String(body.serviceDate) : undefined,
      responsiblePerson:
        body.responsiblePerson !== undefined
          ? String(body.responsiblePerson)
          : undefined,
      referenceNo:
        body.referenceNo !== undefined ? String(body.referenceNo) : undefined,
      description:
        body.description !== undefined ? String(body.description) : undefined,
      contractDetails:
        body.contractDetails !== undefined
          ? String(body.contractDetails)
          : undefined,
      notes: body.notes !== undefined ? String(body.notes) : undefined,
      status: body.status !== undefined ? String(body.status) : undefined,
      attachmentUrl:
        body.attachmentUrl !== undefined ? String(body.attachmentUrl) : undefined,
      eventId:
        body.eventId !== undefined
          ? body.eventId
            ? String(body.eventId)
            : null
          : undefined,
    },
  });

  return NextResponse.json({ vendor });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "vendors", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const bulkIdsParam = searchParams.get("bulkIds");

  if (bulkIdsParam) {
    const ids = bulkIdsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.length > 0) {
      await prisma.vendor.deleteMany({ where: { id: { in: ids } } });
      await recordAuditLog({
        user: auth.user,
        action: "BULK_DELETE_BOOKINGS",
        entity: "Vendor",
        details: `Deleted ${ids.length} booking records`,
      });
    }
    return NextResponse.json({ success: true });
  }

  if (!id) {
    return NextResponse.json({ error: "Booking ID required." }, { status: 400 });
  }

  await prisma.vendor.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
