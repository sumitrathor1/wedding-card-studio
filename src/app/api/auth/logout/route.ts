import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import { clearSessionCookie, getSessionUser } from "@/lib/auth/session";

export async function POST() {
  const user = await getSessionUser();
  await clearSessionCookie();
  if (user) {
    await recordAuditLog({
      user,
      action: "LOGOUT",
      entity: "User",
      entityId: user.id,
      details: "User logged out",
    });
  }
  return NextResponse.json({ success: true });
}
