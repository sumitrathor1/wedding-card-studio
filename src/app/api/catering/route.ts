import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "catering", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;
  const menus = await prisma.cateringMenu.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ menus });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "catering", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const eventName = String(body.eventName || "").trim();
  if (!eventName) {
    return NextResponse.json(
      { error: "Event name is required." },
      { status: 400 }
    );
  }

  const menu = await prisma.cateringMenu.create({
    data: {
      eventName,
      catererName: String(body.catererName || ""),
      contactNumber: String(body.contactNumber || ""),
      perPlatePrice: Number(body.perPlatePrice) || 0,
      expectedGuests: Number(body.expectedGuests) || 0,
      finalGuests: Number(body.finalGuests) || 0,
      advancePaid: Number(body.advancePaid) || 0,
      menuItemsJson:
        typeof body.menuItemsJson === "string"
          ? body.menuItemsJson
          : JSON.stringify(body.menuItemsJson || {}),
      notes: String(body.notes || ""),
    },
  });

  return NextResponse.json({ menu }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "catering", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Menu ID required." }, { status: 400 });
  }

  const menu = await prisma.cateringMenu.update({
    where: { id },
    data: {
      eventName: body.eventName !== undefined ? String(body.eventName) : undefined,
      catererName:
        body.catererName !== undefined ? String(body.catererName) : undefined,
      contactNumber:
        body.contactNumber !== undefined ? String(body.contactNumber) : undefined,
      perPlatePrice:
        body.perPlatePrice !== undefined
          ? Number(body.perPlatePrice) || 0
          : undefined,
      expectedGuests:
        body.expectedGuests !== undefined
          ? Number(body.expectedGuests) || 0
          : undefined,
      finalGuests:
        body.finalGuests !== undefined ? Number(body.finalGuests) || 0 : undefined,
      advancePaid:
        body.advancePaid !== undefined ? Number(body.advancePaid) || 0 : undefined,
      menuItemsJson:
        body.menuItemsJson !== undefined
          ? typeof body.menuItemsJson === "string"
            ? body.menuItemsJson
            : JSON.stringify(body.menuItemsJson)
          : undefined,
      notes: body.notes !== undefined ? String(body.notes) : undefined,
    },
  });

  return NextResponse.json({ menu });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "catering", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Menu ID required." }, { status: 400 });
  }

  await prisma.cateringMenu.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
