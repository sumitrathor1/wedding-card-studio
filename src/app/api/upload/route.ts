import crypto from "crypto";
import { mkdir, writeFile } from "fs/promises";
import { NextResponse } from "next/server";
import path from "path";
import { requireAuth } from "@/lib/auth/session";

const ALLOWED_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB

export async function POST(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No file uploaded." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_EXTENSIONS[file.type.toLowerCase()];
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported file type. Allowed: PNG, JPG, WEBP, PDF." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File must be between 1 byte and 12 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });

    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    const fullPath = path.join(uploadDir, filename);
    await writeFile(fullPath, buffer);

    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    return NextResponse.json({
      url: `${basePath}/api/uploads/${filename}`,
      rawPath: `/api/uploads/${filename}`,
      mimeType: file.type,
      size: file.size,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: "File upload failed." },
      { status: 500 }
    );
  }
}
