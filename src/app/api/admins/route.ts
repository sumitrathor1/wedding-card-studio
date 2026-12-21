import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import {
  ALL_ADMIN_MODULES,
  hashPassword,
  requireAuth,
  validateIndianPhone,
} from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ superAdminOnly: true });
  if (auth.errorResponse) return auth.errorResponse;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      phone: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      permissions: true,
    },
  });

  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ superAdminOnly: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const phone = validateIndianPhone(String(body.phone || ""));
    const password = String(body.password || "");
    const permissionsInput = Array.isArray(body.permissions)
      ? body.permissions
      : [];

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Name is required." },
        { status: 400 }
      );
    }
    if (!phone) {
      return NextResponse.json(
        { error: "Valid 10-digit Indian mobile number is required." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this phone number already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const validModules = new Set<string>(ALL_ADMIN_MODULES);
    const cleanPermissions = permissionsInput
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
          module: p.module,
          canView: Boolean(p.canView),
          canEdit: Boolean(p.canEdit),
          canDelete: Boolean(p.canDelete),
        })
      );

    const created = await prisma.user.create({
      data: {
        name,
        phone,
        passwordHash,
        // Never allow creating SUPER_ADMIN via this endpoint
        role: "ADMIN",
        isActive: true,
        permissions: {
          create: cleanPermissions,
        },
      },
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        permissions: true,
      },
    });

    await recordAuditLog({
      user: auth.user,
      action: "CREATE_ADMIN",
      entity: "User",
      entityId: created.id,
      details: `Created admin ${created.name} (${created.phone})`,
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error("Create admin error:", err);
    return NextResponse.json(
      { error: "Failed to create admin account." },
      { status: 500 }
    );
  }
}
