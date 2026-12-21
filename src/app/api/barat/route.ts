import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { ensureInitialWeddingData } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "barat", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  await ensureInitialWeddingData();
  const barat = await prisma.baratPlan.findUnique({ where: { id: "main" } });
  return NextResponse.json({ barat });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "barat", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const barat = await prisma.baratPlan.upsert({
    where: { id: "main" },
    update: {
      startingLocation:
        body.startingLocation !== undefined ? String(body.startingLocation) : undefined,
      destination:
        body.destination !== undefined ? String(body.destination) : undefined,
      reportingTime:
        body.reportingTime !== undefined ? String(body.reportingTime) : undefined,
      departureTime:
        body.departureTime !== undefined ? String(body.departureTime) : undefined,
      expectedArrivalTime:
        body.expectedArrivalTime !== undefined
          ? String(body.expectedArrivalTime)
          : undefined,
      route: body.route !== undefined ? String(body.route) : undefined,
      vehicleDetails:
        body.vehicleDetails !== undefined ? String(body.vehicleDetails) : undefined,
      responsiblePerson:
        body.responsiblePerson !== undefined
          ? String(body.responsiblePerson)
          : undefined,
      contactNumber:
        body.contactNumber !== undefined ? String(body.contactNumber) : undefined,
      vehicleCount:
        body.vehicleCount !== undefined ? Number(body.vehicleCount) || 0 : undefined,
      guestCount:
        body.guestCount !== undefined ? Number(body.guestCount) || 0 : undefined,
      servicesJson:
        body.servicesJson !== undefined
          ? typeof body.servicesJson === "string"
            ? body.servicesJson
            : JSON.stringify(body.servicesJson)
          : undefined,
      checklistJson:
        body.checklistJson !== undefined
          ? typeof body.checklistJson === "string"
            ? body.checklistJson
            : JSON.stringify(body.checklistJson)
          : undefined,
    },
    create: { id: "main" },
  });

  return NextResponse.json({ barat });
}
