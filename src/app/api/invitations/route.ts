import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "invitations", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  const templates = await prisma.invitationTemplate.findMany({
    orderBy: { updatedAt: "desc" },
    include: { pages: { orderBy: { pageNumber: "asc" } } },
  });
  return NextResponse.json({ templates });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "invitations", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const name = String(body.name || "Wedding Invitation").trim();
  const targetPageIndex = Math.max(0, Number(body.targetPageIndex) || 0);
  const presetConfig =
    typeof body.presetConfig === "string"
      ? body.presetConfig
      : JSON.stringify(body.presetConfig || {});
  const pages = Array.isArray(body.pages) ? body.pages : [];

  if (pages.length === 0) {
    return NextResponse.json(
      { error: "At least one invitation page is required." },
      { status: 400 }
    );
  }

  if (body.isActive !== false) {
    await prisma.invitationTemplate.updateMany({
      data: { isActive: false },
    });
  }

  const created = await prisma.invitationTemplate.create({
    data: {
      name,
      targetPageIndex,
      presetConfig,
      isActive: body.isActive !== false,
      pages: {
        create: pages.map(
          (
            p: {
              title?: string;
              imageUrl: string;
              width?: number;
              height?: number;
            },
            idx: number
          ) => ({
            pageNumber: idx + 1,
            title: String(p.title || `Page ${idx + 1}`),
            imageUrl: String(p.imageUrl),
            width: Number(p.width) || 1000,
            height: Number(p.height) || 1400,
          })
        ),
      },
    },
    include: { pages: { orderBy: { pageNumber: "asc" } } },
  });

  return NextResponse.json({ template: created }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "invitations", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Template ID required." }, { status: 400 });
  }

  await prisma.invitationTemplate.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
