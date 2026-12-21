import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit/logger";
import { checkRateLimit, resetRateLimit } from "@/lib/auth/rateLimit";
import {
  createSessionToken,
  setSessionCookie,
  validateIndianPhone,
  verifyPassword,
} from "@/lib/auth/session";
import { ensureInitialWeddingData } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";

export async function POST(req: Request) {
  try {
    await ensureInitialWeddingData();

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rl = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Please try again in ${rl.retryAfterSec} seconds.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const phone = validateIndianPhone(String(body.phone || ""));
    const password = String(body.password || "");

    if (!phone) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    if (!password) {
      return NextResponse.json(
        { error: "Password is required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { phone },
      include: { permissions: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid phone number or password." },
        { status: 401 }
      );
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const mins = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000
      );
      return NextResponse.json(
        {
          error: `Account temporarily locked due to failed attempts. Try again in ${mins} minute(s).`,
        },
        { status: 423 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= 5;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : attempts,
          lockedUntil: shouldLock
            ? new Date(Date.now() + 15 * 60 * 1000)
            : null,
        },
      });
      return NextResponse.json(
        {
          error: shouldLock
            ? "Too many failed attempts. Account locked for 15 minutes."
            : "Invalid phone number or password.",
        },
        { status: 401 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    resetRateLimit(`login:${ip}`);

    const token = await createSessionToken({ userId: user.id, role: user.role });
    await setSessionCookie(token);

    await recordAuditLog({
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN",
        permissions: {},
      },
      action: "LOGIN",
      entity: "User",
      entityId: user.id,
      details: "Successful login",
      ipAddress: ip,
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
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Login failed. Please try again." },
      { status: 500 }
    );
  }
}
