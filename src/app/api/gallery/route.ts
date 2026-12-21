import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "website", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  const images = await prisma.galleryImage.findMany({
    orderBy: { sortOrder: "asc" },
  });
  return NextResponse.json({ images });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "website", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const imageUrl = String(body.imageUrl || "").trim();
  if (!imageUrl) {
    return NextResponse.json(
      { error: "Image URL is required." },
      { status: 400 }
    );
  }

  const image = await prisma.galleryImage.create({
    data: {
      title: String(body.title || "").trim(),
      caption: String(body.caption || "").trim(),
      category: String(body.category || "Couple Memories"),
      imageUrl,
      sortOrder: Number(body.sortOrder) || 0,
    },
  });

  return NextResponse.json({ image }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "website", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Image ID required." }, { status: 400 });
  }

  await prisma.galleryImage.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
