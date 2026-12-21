import { AuthenticatedUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function recordAuditLog(params: {
  user?: AuthenticatedUser | null;
  action: string;
  entity: string;
  entityId?: string;
  details?: string;
  ipAddress?: string;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.user?.id ?? null,
        userName: params.user?.name ?? "System",
        userPhone: params.user?.phone ?? "",
        action: params.action,
        entity: params.entity,
        entityId: params.entityId ?? "",
        details: params.details ?? "",
        ipAddress: params.ipAddress ?? "",
      },
    });
  } catch {
    // Never crash business operations if audit logging fails
  }
}
