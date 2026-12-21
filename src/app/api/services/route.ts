import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const mod = searchParams.get("module");

  const items = await prisma.weddingServiceItem.findMany({
    where: mod ? { module: mod } : undefined,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const title = String(body.title || "").trim();
  const mod = String(body.module || "").trim();
  if (!title || !mod) {
    return NextResponse.json(
      { error: "Title and module are required." },
      { status: 400 }
    );
  }

  const item = await prisma.weddingServiceItem.create({
    data: {
      module: mod,
      title,
      vendorName: String(body.vendorName || ""),
      contactNumber: String(body.contactNumber || ""),
      detailsJson:
        typeof body.detailsJson === "string"
          ? body.detailsJson
          : JSON.stringify(body.detailsJson || {}),
      cost: Number(body.cost) || 0,
      advancePaid: Number(body.advancePaid) || 0,
      status: String(body.status || "Planned"),
      referenceImageUrl: String(body.referenceImageUrl || ""),
      notes: String(body.notes || ""),
    },
  });

  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Item ID required." }, { status: 400 });
  }

  const item = await prisma.weddingServiceItem.update({
    where: { id },
    data: {
      title: body.title !== undefined ? String(body.title) : undefined,
      vendorName:
        body.vendorName !== undefined ? String(body.vendorName) : undefined,
      contactNumber:
        body.contactNumber !== undefined ? String(body.contactNumber) : undefined,
      detailsJson:
        body.detailsJson !== undefined
          ? typeof body.detailsJson === "string"
            ? body.detailsJson
            : JSON.stringify(body.detailsJson)
          : undefined,
      cost: body.cost !== undefined ? Number(body.cost) || 0 : undefined,
      advancePaid:
        body.advancePaid !== undefined ? Number(body.advancePaid) || 0 : undefined,
      status: body.status !== undefined ? String(body.status) : undefined,
      referenceImageUrl:
        body.referenceImageUrl !== undefined
          ? String(body.referenceImageUrl)
          : undefined,
      notes: body.notes !== undefined ? String(body.notes) : undefined,
    },
  });

  return NextResponse.json({ item });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Item ID required." }, { status: 400 });
  }

  await prisma.weddingServiceItem.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
