import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import {
  ALL_ADMIN_MODULES,
  hashPassword,
  requireAuth,
} from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth({ superAdminOnly: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const body = await req.json();
  const updateData: {
    name?: string;
    isActive?: boolean;
    passwordHash?: string;
  } = {};

  if (typeof body.name === "string" && body.name.trim().length >= 2) {
    updateData.name = body.name.trim();
  }
  if (typeof body.isActive === "boolean" && target.id !== auth.user.id) {
    updateData.isActive = body.isActive;
  }
  if (typeof body.newPassword === "string" && body.newPassword.length >= 8) {
    updateData.passwordHash = await hashPassword(body.newPassword);
  }

  await prisma.user.update({
    where: { id },
    data: updateData,
  });

  if (Array.isArray(body.permissions) && target.role !== "SUPER_ADMIN") {
    const validModules = new Set<string>(ALL_ADMIN_MODULES);
    await prisma.adminPermission.deleteMany({ where: { userId: id } });
    const clean = body.permissions
      .filter(
        (p: { module?: string }) =>
          typeof p.module === "string" && validModules.has(p.module)
      )
      .map(
        (p: {
          module: string;
          canView?: boolean;
          canEdit?: boolean;
          canDelete?: boolean;
        }) => ({
          userId: id,
          module: p.module,
          canView: Boolean(p.canView),
          canEdit: Boolean(p.canEdit),
          canDelete: Boolean(p.canDelete),
        })
      );
    if (clean.length > 0) {
      await prisma.adminPermission.createMany({ data: clean });
    }
  }

  const updated = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      phone: true,
      role: true,
      isActive: true,
      permissions: true,
    },
  });

  await recordAuditLog({
    user: auth.user,
    action: "UPDATE_ADMIN",
    entity: "User",
    entityId: id,
    details: `Updated admin ${target.name}`,
  });

  return NextResponse.json({ user: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth({ superAdminOnly: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (id === auth.user.id) {
    return NextResponse.json(
      { error: "You cannot delete your own Super Admin account." },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  if (target.role === "SUPER_ADMIN") {
    return NextResponse.json(
      { error: "Super Admin accounts cannot be deleted here." },
      { status: 403 }
    );
  }

  await prisma.user.delete({ where: { id } });

  await recordAuditLog({
    user: auth.user,
    action: "DELETE_ADMIN",
    entity: "User",
    entityId: id,
    details: `Deleted admin ${target.name} (${target.phone})`,
  });

  return NextResponse.json({ success: true });
}
