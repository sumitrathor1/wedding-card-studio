import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "rsvp", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  const responses = await prisma.rsvpResponse.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    responses: responses.map((r) => ({
      ...r,
      selectedEvents: (() => {
        try {
          return JSON.parse(r.selectedEvents);
        } catch {
          return [];
        }
      })(),
    })),
  });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "rsvp", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "RSVP ID required." }, { status: 400 });
  }

  await prisma.rsvpResponse.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
