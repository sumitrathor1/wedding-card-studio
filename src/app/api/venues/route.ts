import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "venue", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;
  const venues = await prisma.venueDetail.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ venues });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "venue", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const venueName = String(body.venueName || "").trim();
  if (!venueName) {
    return NextResponse.json(
      { error: "Venue name is required." },
      { status: 400 }
    );
  }

  const venue = await prisma.venueDetail.create({
    data: {
      venueName,
      contactPerson: String(body.contactPerson || ""),
      phone: String(body.phone || ""),
      address: String(body.address || ""),
      mapUrl: String(body.mapUrl || ""),
      capacity: Number(body.capacity) || 0,
      bookingDate: String(body.bookingDate || ""),
      eventDate: String(body.eventDate || ""),
      totalCharges: Number(body.totalCharges) || 0,
      advancePaid: Number(body.advancePaid) || 0,
      facilitiesJson:
        typeof body.facilitiesJson === "string"
          ? body.facilitiesJson
          : JSON.stringify(body.facilitiesJson || {}),
      photoUrl: String(body.photoUrl || ""),
      floorPlanUrl: String(body.floorPlanUrl || ""),
      notes: String(body.notes || ""),
    },
  });

  return NextResponse.json({ venue }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "venue", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Venue ID required." }, { status: 400 });
  }

  const venue = await prisma.venueDetail.update({
    where: { id },
    data: {
      venueName: body.venueName !== undefined ? String(body.venueName) : undefined,
      contactPerson:
        body.contactPerson !== undefined ? String(body.contactPerson) : undefined,
      phone: body.phone !== undefined ? String(body.phone) : undefined,
      address: body.address !== undefined ? String(body.address) : undefined,
      mapUrl: body.mapUrl !== undefined ? String(body.mapUrl) : undefined,
      capacity:
        body.capacity !== undefined ? Number(body.capacity) || 0 : undefined,
      bookingDate:
        body.bookingDate !== undefined ? String(body.bookingDate) : undefined,
      eventDate: body.eventDate !== undefined ? String(body.eventDate) : undefined,
      totalCharges:
        body.totalCharges !== undefined
          ? Number(body.totalCharges) || 0
          : undefined,
      advancePaid:
        body.advancePaid !== undefined ? Number(body.advancePaid) || 0 : undefined,
      facilitiesJson:
        body.facilitiesJson !== undefined
          ? typeof body.facilitiesJson === "string"
            ? body.facilitiesJson
            : JSON.stringify(body.facilitiesJson)
          : undefined,
      photoUrl: body.photoUrl !== undefined ? String(body.photoUrl) : undefined,
      floorPlanUrl:
        body.floorPlanUrl !== undefined ? String(body.floorPlanUrl) : undefined,
      notes: body.notes !== undefined ? String(body.notes) : undefined,
    },
  });

  return NextResponse.json({ venue });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "venue", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Venue ID required." }, { status: 400 });
  }

  await prisma.venueDetail.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
