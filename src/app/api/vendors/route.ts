import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "vendors", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  const vendors = await prisma.vendor.findMany({
    orderBy: { createdAt: "desc" },
    include: { event: { select: { id: true, name: true } } },
  });

  return NextResponse.json({ vendors });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "vendors", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const vendorName = String(body.vendorName || "").trim();
  const phone = String(body.phone || "").trim();
  if (!vendorName || !phone) {
    return NextResponse.json(
      { error: "Vendor name and phone number are required." },
      { status: 400 }
    );
  }

  const vendor = await prisma.vendor.create({
    data: {
      vendorName,
      businessName: String(body.businessName || ""),
      phone,
      alternatePhone: String(body.alternatePhone || ""),
      address: String(body.address || ""),
      category: String(body.category || "Other"),
      contactPerson: String(body.contactPerson || ""),
      quotedPrice: Number(body.quotedPrice) || 0,
      finalPrice: Number(body.finalPrice) || 0,
      advancePaid: Number(body.advancePaid) || 0,
      bookingDate: String(body.bookingDate || ""),
      serviceDate: String(body.serviceDate || ""),
      contractDetails: String(body.contractDetails || ""),
      notes: String(body.notes || ""),
      status: String(body.status || "Not Contacted"),
      attachmentUrl: String(body.attachmentUrl || ""),
      eventId: body.eventId ? String(body.eventId) : null,
    },
  });

  await recordAuditLog({
    user: auth.user,
    action: "CREATE_VENDOR",
    entity: "Vendor",
    entityId: vendor.id,
    details: `Added vendor: ${vendor.vendorName} (${vendor.category})`,
  });

  return NextResponse.json({ vendor }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "vendors", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Vendor ID required." }, { status: 400 });
  }

  const vendor = await prisma.vendor.update({
    where: { id },
    data: {
      vendorName: body.vendorName !== undefined ? String(body.vendorName) : undefined,
      businessName:
        body.businessName !== undefined ? String(body.businessName) : undefined,
      phone: body.phone !== undefined ? String(body.phone) : undefined,
      alternatePhone:
        body.alternatePhone !== undefined ? String(body.alternatePhone) : undefined,
      address: body.address !== undefined ? String(body.address) : undefined,
      category: body.category !== undefined ? String(body.category) : undefined,
      contactPerson:
        body.contactPerson !== undefined ? String(body.contactPerson) : undefined,
      quotedPrice:
        body.quotedPrice !== undefined ? Number(body.quotedPrice) || 0 : undefined,
      finalPrice:
        body.finalPrice !== undefined ? Number(body.finalPrice) || 0 : undefined,
      advancePaid:
        body.advancePaid !== undefined ? Number(body.advancePaid) || 0 : undefined,
      bookingDate:
        body.bookingDate !== undefined ? String(body.bookingDate) : undefined,
      serviceDate:
        body.serviceDate !== undefined ? String(body.serviceDate) : undefined,
      contractDetails:
        body.contractDetails !== undefined ? String(body.contractDetails) : undefined,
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
  if (!id) {
    return NextResponse.json({ error: "Vendor ID required." }, { status: 400 });
  }

  await prisma.vendor.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
