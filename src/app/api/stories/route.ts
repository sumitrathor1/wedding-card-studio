import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "website", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  const stories = await prisma.weddingStory.findMany({
    orderBy: { sortOrder: "asc" },
  });
  return NextResponse.json({ stories });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "website", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  if (Array.isArray(body.reorderIds)) {
    const ids = body.reorderIds.map(String);
    await Promise.all(
      ids.map((id: string, index: number) =>
        prisma.weddingStory.update({
          where: { id },
          data: { sortOrder: index + 1 },
        })
      )
    );
    const stories = await prisma.weddingStory.findMany({
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ stories });
  }

  const title = String(body.title || "").trim();
  if (!title) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }

  const maxSort = await prisma.weddingStory.aggregate({
    _max: { sortOrder: true },
  });

  const story = await prisma.weddingStory.create({
    data: {
      title,
      description: String(body.description || "").trim(),
      imageUrl: String(body.imageUrl || "").trim(),
      storyDate: String(body.storyDate || "").trim(),
      location: String(body.location || "").trim(),
      sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
    },
  });

  await recordAuditLog({
    user: auth.user,
    action: "CREATE_STORY",
    entity: "WeddingStory",
    entityId: story.id,
    details: `Added story section: ${story.title}`,
  });

  return NextResponse.json({ story }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "website", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Story ID required." }, { status: 400 });
  }

  const story = await prisma.weddingStory.update({
    where: { id },
    data: {
      title: body.title !== undefined ? String(body.title) : undefined,
      description:
        body.description !== undefined ? String(body.description) : undefined,
      imageUrl:
        body.imageUrl !== undefined ? String(body.imageUrl) : undefined,
      storyDate:
        body.storyDate !== undefined ? String(body.storyDate) : undefined,
      location:
        body.location !== undefined ? String(body.location) : undefined,
    },
  });

  return NextResponse.json({ story });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "website", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Story ID required." }, { status: 400 });
  }

  await prisma.weddingStory.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
