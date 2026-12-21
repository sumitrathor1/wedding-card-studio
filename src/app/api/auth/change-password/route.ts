import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import {
  hashPassword,
  requireAuth,
  verifyPassword,
} from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function POST(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const currentPassword = String(body.currentPassword || "");
  const newPassword = String(body.newPassword || "");

  if (newPassword.length < 8) {
    return NextResponse.json(
      { error: "New password must be at least 8 characters." },
      { status: 400 }
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: auth.user.id },
  });
  if (!dbUser) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const valid = await verifyPassword(currentPassword, dbUser.passwordHash);
  if (!valid) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: dbUser.id },
    data: { passwordHash },
  });

  await recordAuditLog({
    user: auth.user,
    action: "CHANGE_PASSWORD",
    entity: "User",
    entityId: dbUser.id,
    details: "User updated their password",
  });

  return NextResponse.json({ success: true });
}
