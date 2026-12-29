import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ALL_ADMIN_MODULES,
  AdminModule,
  AuthenticatedUser,
  UserRole,
} from "@/lib/auth/types";
import { prisma } from "@/lib/db/prisma";

export { ALL_ADMIN_MODULES };
export type { AdminModule, AuthenticatedUser, UserRole };

export const SESSION_COOKIE_NAME = "md_wedding_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "dev-fallback-secret-change-in-production-2026";
  return new TextEncoder().encode(secret);
}

export function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function validateIndianPhone(input: string): string | null {
  const normalized = normalizeIndianPhone(input);
  if (!/^[6-9]\d{9}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(payload: {
  userId: string;
  role: string;
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("90d")
    .sign(getJwtSecret());
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP_COOKIES !== "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, getJwtSecret());
    const userId = payload.userId;
    if (typeof userId !== "string") return null;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { permissions: true },
    });

    if (!user || !user.isActive) return null;

    const permissions: AuthenticatedUser["permissions"] = {};
    for (const p of user.permissions) {
      permissions[p.module] = {
        canView: p.canView,
        canEdit: p.canEdit,
        canDelete: p.canDelete,
      };
    }

    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN",
      permissions,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(options?: {
  superAdminOnly?: boolean;
  module?: AdminModule;
  action?: "view" | "edit" | "delete";
}): Promise<
  | { user: AuthenticatedUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please log in." },
        { status: 401 }
      ),
    };
  }

  if (user.role === "SUPER_ADMIN") {
    return { user };
  }

  if (options?.superAdminOnly) {
    return {
      errorResponse: NextResponse.json(
        { error: "Super Admin permission required for this action." },
        { status: 403 }
      ),
    };
  }

  if (options?.module) {
    const perm = user.permissions[options.module];
    const action = options.action || "view";
    const allowed =
      perm &&
      ((action === "view" && perm.canView) ||
        (action === "edit" && perm.canEdit) ||
        (action === "delete" && perm.canDelete));

    if (!allowed) {
      return {
        errorResponse: NextResponse.json(
          { error: `You do not have ${action} permission for ${options.module}.` },
          { status: 403 }
        ),
      };
    }
  }

  return { user };
}
