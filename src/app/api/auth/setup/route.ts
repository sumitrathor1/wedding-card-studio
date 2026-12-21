import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import {
  createSessionToken,
  hashPassword,
  setSessionCookie,
  validateIndianPhone,
} from "@/lib/auth/session";
import { ensureInitialWeddingData, hasSuperAdmin } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  await ensureInitialWeddingData();
  const initialized = await hasSuperAdmin();
  return NextResponse.json({ initialized });
}

export async function POST(req: Request) {
  try {
    await ensureInitialWeddingData();
    const alreadyExists = await hasSuperAdmin();
    if (alreadyExists) {
      return NextResponse.json(
        { error: "Super Admin is already initialized. Please log in." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    const phone = validateIndianPhone(String(body.phone || ""));
    const password = String(body.password || "");
    const setupToken = String(body.setupToken || "");

    const expectedToken = process.env.SUPER_ADMIN_SETUP_TOKEN;
    if (expectedToken && setupToken !== expectedToken) {
      return NextResponse.json(
        { error: "Invalid Super Admin setup token." },
        { status: 403 }
      );
    }

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Please enter a valid full name." },
        { status: 400 }
      );
    }

    if (!phone) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        name,
        phone,
        passwordHash,
        role: "SUPER_ADMIN",
        isActive: true,
      },
    });

    const token = await createSessionToken({ userId: user.id, role: user.role });
    await setSessionCookie(token);

    await recordAuditLog({
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: "SUPER_ADMIN",
        permissions: {},
      },
      action: "SUPER_ADMIN_SETUP",
      entity: "User",
      entityId: user.id,
      details: "Initialized first Super Admin account",
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Setup error:", err);
    return NextResponse.json(
      { error: "Failed to initialize Super Admin." },
      { status: 500 }
    );
  }
}
