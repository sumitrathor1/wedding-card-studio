import { NextResponse } from "next/server";
import { ensureInitialWeddingData } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  try {
    await ensureInitialWeddingData();

    const [profile, stories, gallery, events, activeInvitation] =
      await Promise.all([
        prisma.weddingProfile.findUnique({ where: { id: "main" } }),
        prisma.weddingStory.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.galleryImage.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.weddingEvent.findMany({
          where: { showOnPublic: true },
          orderBy: { eventDate: "asc" },
        }),
        prisma.invitationTemplate.findFirst({
          where: { isActive: true },
          include: { pages: { orderBy: { pageNumber: "asc" } } },
          orderBy: { updatedAt: "desc" },
        }),
      ]);

    return NextResponse.json({
      profile,
      stories,
      gallery,
      events,
      activeInvitation,
    });
  } catch (err) {
    console.error("Public wedding fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load wedding details." },
      { status: 500 }
    );
  }
}
