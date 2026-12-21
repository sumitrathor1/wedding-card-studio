import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import { normalizeIndianPhone, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "guests", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  const guests = await prisma.guest.findMany({
    orderBy: { createdAt: "desc" },
  });

  // Duplicate phone detection map
  const phoneCounts = new Map<string, number>();
  for (const g of guests) {
    const p = normalizeIndianPhone(g.phone);
    if (p) phoneCounts.set(p, (phoneCounts.get(p) ?? 0) + 1);
  }

  const enriched = guests.map((g) => ({
    ...g,
    assignedEvents: (() => {
      try {
        return JSON.parse(g.assignedEvents);
      } catch {
        return [];
      }
    })(),
    isDuplicatePhone:
      (phoneCounts.get(normalizeIndianPhone(g.phone)) ?? 0) > 1,
  }));

  return NextResponse.json({ guests: enriched });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "guests", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();

  // Bulk import array of guests
  if (Array.isArray(body.bulkGuests)) {
    const rows = body.bulkGuests as Array<{
      fullName?: string;
      phone?: string;
      city?: string;
      category?: string;
      familyMembers?: number;
      familyName?: string;
      relationship?: string;
    }>;

    const validRows = rows
      .map((r) => ({
        fullName: String(r.fullName || "").trim(),
        phone: normalizeIndianPhone(String(r.phone || "")) || String(r.phone || "").trim(),
        city: String(r.city || "").trim(),
        category: String(r.category || "Family").trim(),
        familyMembers: Math.max(1, Number(r.familyMembers) || 1),
        familyName: String(r.familyName || "").trim(),
        relationship: String(r.relationship || "").trim(),
      }))
      .filter((r) => r.fullName.length > 0);

    if (validRows.length === 0) {
      return NextResponse.json(
        { error: "No valid guest rows found to import." },
        { status: 400 }
      );
    }

    await prisma.guest.createMany({ data: validRows });
    await recordAuditLog({
      user: auth.user,
      action: "BULK_IMPORT_GUESTS",
      entity: "Guest",
      details: `Imported ${validRows.length} guests`,
    });

    return NextResponse.json({ importedCount: validRows.length }, { status: 201 });
  }

  const fullName = String(body.fullName || "").trim();
  const phone = normalizeIndianPhone(String(body.phone || "")) || String(body.phone || "").trim();

  if (!fullName) {
    return NextResponse.json(
      { error: "Guest full name is required." },
      { status: 400 }
    );
  }
  if (!phone) {
    return NextResponse.json(
      { error: "Phone number is required." },
      { status: 400 }
    );
  }

  const guest = await prisma.guest.create({
    data: {
      fullName,
      phone,
      alternatePhone: String(body.alternatePhone || "").trim(),
      address: String(body.address || "").trim(),
      city: String(body.city || "").trim(),
      familyName: String(body.familyName || "").trim(),
      category: String(body.category || "Family"),
      familyMembers: Math.max(1, Number(body.familyMembers) || 1),
      relationship: String(body.relationship || "").trim(),
      invitationStatus: String(body.invitationStatus || "Not Sent"),
      rsvpStatus: String(body.rsvpStatus || "Pending"),
      assignedEvents: JSON.stringify(
        Array.isArray(body.assignedEvents) ? body.assignedEvents : []
      ),
      notes: String(body.notes || "").trim(),
    },
  });

  await recordAuditLog({
    user: auth.user,
    action: "CREATE_GUEST",
    entity: "Guest",
    entityId: guest.id,
    details: `Added guest: ${guest.fullName}`,
  });

  return NextResponse.json({ guest }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "guests", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Guest ID required." }, { status: 400 });
  }

  const guest = await prisma.guest.update({
    where: { id },
    data: {
      fullName: body.fullName !== undefined ? String(body.fullName).trim() : undefined,
      phone:
        body.phone !== undefined
          ? normalizeIndianPhone(String(body.phone)) || String(body.phone).trim()
          : undefined,
      alternatePhone:
        body.alternatePhone !== undefined ? String(body.alternatePhone).trim() : undefined,
      address: body.address !== undefined ? String(body.address).trim() : undefined,
      city: body.city !== undefined ? String(body.city).trim() : undefined,
      familyName: body.familyName !== undefined ? String(body.familyName).trim() : undefined,
      category: body.category !== undefined ? String(body.category) : undefined,
      familyMembers:
        body.familyMembers !== undefined
          ? Math.max(1, Number(body.familyMembers) || 1)
          : undefined,
      relationship:
        body.relationship !== undefined ? String(body.relationship).trim() : undefined,
      invitationStatus:
        body.invitationStatus !== undefined ? String(body.invitationStatus) : undefined,
      rsvpStatus: body.rsvpStatus !== undefined ? String(body.rsvpStatus) : undefined,
      assignedEvents:
        body.assignedEvents !== undefined
          ? JSON.stringify(Array.isArray(body.assignedEvents) ? body.assignedEvents : [])
          : undefined,
      notes: body.notes !== undefined ? String(body.notes).trim() : undefined,
    },
  });

  return NextResponse.json({ guest });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "guests", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Guest ID required." }, { status: 400 });
  }

  await prisma.guest.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
