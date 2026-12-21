import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "events", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  const events = await prisma.weddingEvent.findMany({
    orderBy: { eventDate: "asc" },
    include: {
      vendors: { select: { id: true, vendorName: true, category: true } },
      tasks: { select: { id: true, title: true, status: true } },
      expenses: { select: { id: true, title: true, amount: true } },
    },
  });
  return NextResponse.json({ events });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "events", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const name = String(body.name || "").trim();
  const eventDate = String(body.eventDate || "").trim();

  if (!name || !eventDate) {
    return NextResponse.json(
      { error: "Event name and date are required." },
      { status: 400 }
    );
  }

  const event = await prisma.weddingEvent.create({
    data: {
      name,
      category: String(body.category || "Wedding"),
      eventDate,
      startTime: String(body.startTime || ""),
      endTime: String(body.endTime || ""),
      venue: String(body.venue || ""),
      address: String(body.address || ""),
      mapUrl: String(body.mapUrl || ""),
      dressCode: String(body.dressCode || ""),
      budget: Number(body.budget) || 0,
      responsiblePerson: String(body.responsiblePerson || ""),
      contactNumber: String(body.contactNumber || ""),
      description: String(body.description || ""),
      notes: String(body.notes || ""),
      imageUrl: String(body.imageUrl || ""),
      status: String(body.status || "Planned"),
      showOnPublic: body.showOnPublic !== false,
    },
  });

  await recordAuditLog({
    user: auth.user,
    action: "CREATE_EVENT",
    entity: "WeddingEvent",
    entityId: event.id,
    details: `Created event: ${event.name}`,
  });

  return NextResponse.json({ event }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "events", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Event ID required." }, { status: 400 });
  }

  const event = await prisma.weddingEvent.update({
    where: { id },
    data: {
      name: body.name !== undefined ? String(body.name).trim() : undefined,
      category: body.category !== undefined ? String(body.category) : undefined,
      eventDate: body.eventDate !== undefined ? String(body.eventDate) : undefined,
      startTime: body.startTime !== undefined ? String(body.startTime) : undefined,
      endTime: body.endTime !== undefined ? String(body.endTime) : undefined,
      venue: body.venue !== undefined ? String(body.venue) : undefined,
      address: body.address !== undefined ? String(body.address) : undefined,
      mapUrl: body.mapUrl !== undefined ? String(body.mapUrl) : undefined,
      dressCode: body.dressCode !== undefined ? String(body.dressCode) : undefined,
      budget: body.budget !== undefined ? Number(body.budget) || 0 : undefined,
      responsiblePerson:
        body.responsiblePerson !== undefined ? String(body.responsiblePerson) : undefined,
      contactNumber:
        body.contactNumber !== undefined ? String(body.contactNumber) : undefined,
      description:
        body.description !== undefined ? String(body.description) : undefined,
      notes: body.notes !== undefined ? String(body.notes) : undefined,
      imageUrl: body.imageUrl !== undefined ? String(body.imageUrl) : undefined,
      status: body.status !== undefined ? String(body.status) : undefined,
      showOnPublic:
        body.showOnPublic !== undefined ? Boolean(body.showOnPublic) : undefined,
    },
  });

  return NextResponse.json({ event });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "events", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Event ID required." }, { status: 400 });
  }

  await prisma.weddingEvent.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
