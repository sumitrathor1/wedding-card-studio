import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import { requireAuth } from "@/lib/auth/session";
import { ensureInitialWeddingData } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;
  await ensureInitialWeddingData();
  const profile = await prisma.weddingProfile.findUnique({
    where: { id: "main" },
  });
  return NextResponse.json({ profile });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "website", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const allowedFields = [
    "groomName",
    "brideName",
    "weddingDate",
    "heroHeading",
    "heroSubheading",
    "heroQuote",
    "heroImageUrl",
    "venueSummary",
    "totalBudget",
    "footerNote",
    "musicUrl",
    "rsvpEnabled",
  ] as const;

  const data: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (body[key] !== undefined) {
      data[key] =
        key === "totalBudget"
          ? Number(body[key]) || 0
          : key === "rsvpEnabled"
          ? Boolean(body[key])
          : String(body[key]);
    }
  }

  const profile = await prisma.weddingProfile.upsert({
    where: { id: "main" },
    update: data,
    create: { id: "main", ...data },
  });

  await recordAuditLog({
    user: auth.user,
    action: "UPDATE_PROFILE",
    entity: "WeddingProfile",
    entityId: "main",
    details: "Updated wedding profile / website settings",
  });

  return NextResponse.json({ profile });
}
