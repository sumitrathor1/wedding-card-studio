import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "travel", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  const [vehicles, accommodations] = await Promise.all([
    prisma.travelVehicle.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.accommodation.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  return NextResponse.json({ vehicles, accommodations });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "travel", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  if (body.kind === "accommodation") {
    const hotelName = String(body.hotelName || "").trim();
    if (!hotelName) {
      return NextResponse.json(
        { error: "Hotel name is required." },
        { status: 400 }
      );
    }
    const item = await prisma.accommodation.create({
      data: {
        hotelName,
        roomNumber: String(body.roomNumber || ""),
        guestName: String(body.guestName || ""),
        checkIn: String(body.checkIn || ""),
        checkOut: String(body.checkOut || ""),
        roomCharges: Number(body.roomCharges) || 0,
        paymentStatus: String(body.paymentStatus || "Pending"),
        notes: String(body.notes || ""),
      },
    });
    return NextResponse.json({ accommodation: item }, { status: 201 });
  }

  const vehicle = await prisma.travelVehicle.create({
    data: {
      vehicleType: String(body.vehicleType || "Car"),
      vehicleNumber: String(body.vehicleNumber || ""),
      driverName: String(body.driverName || ""),
      driverContact: String(body.driverContact || ""),
      route: String(body.route || ""),
      pickupTime: String(body.pickupTime || ""),
      assignedGuests: String(body.assignedGuests || ""),
      notes: String(body.notes || ""),
    },
  });

  return NextResponse.json({ vehicle }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "travel", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID required." }, { status: 400 });
  }

  if (kind === "accommodation") {
    await prisma.accommodation.delete({ where: { id } });
  } else {
    await prisma.travelVehicle.delete({ where: { id } });
  }
  return NextResponse.json({ success: true });
}
