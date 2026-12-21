import React from "react";
import { PublicWeddingSite } from "@/components/public/PublicWeddingSite";
import { ensureInitialWeddingData } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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

  return (
    <PublicWeddingSite
      initialData={{
        profile,
        stories,
        gallery,
        events,
        activeInvitation,
      }}
    />
  );
}
