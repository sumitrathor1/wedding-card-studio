import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { ensureInitialWeddingData } from "@/lib/db/bootstrap";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const auth = await requireAuth({ module: "tasks", action: "view" });
  if (auth.errorResponse) return auth.errorResponse;

  await ensureInitialWeddingData();
  const tasks = await prisma.weddingTask.findMany({
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
    include: { event: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ tasks });
}

export async function POST(req: Request) {
  const auth = await requireAuth({ module: "tasks", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const title = String(body.title || "").trim();
  if (!title) {
    return NextResponse.json(
      { error: "Task title is required." },
      { status: 400 }
    );
  }

  const task = await prisma.weddingTask.create({
    data: {
      title,
      description: String(body.description || ""),
      assignedPerson: String(body.assignedPerson || ""),
      dueDate: String(body.dueDate || ""),
      priority: String(body.priority || "Medium"),
      eventId: body.eventId ? String(body.eventId) : null,
      status: String(body.status || "Pending"),
      notes: String(body.notes || ""),
    },
  });

  return NextResponse.json({ task }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ module: "tasks", action: "edit" });
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Task ID required." }, { status: 400 });
  }

  const task = await prisma.weddingTask.update({
    where: { id },
    data: {
      title: body.title !== undefined ? String(body.title) : undefined,
      description:
        body.description !== undefined ? String(body.description) : undefined,
      assignedPerson:
        body.assignedPerson !== undefined
          ? String(body.assignedPerson)
          : undefined,
      dueDate: body.dueDate !== undefined ? String(body.dueDate) : undefined,
      priority: body.priority !== undefined ? String(body.priority) : undefined,
      status: body.status !== undefined ? String(body.status) : undefined,
      notes: body.notes !== undefined ? String(body.notes) : undefined,
      eventId:
        body.eventId !== undefined
          ? body.eventId
            ? String(body.eventId)
            : null
          : undefined,
    },
  });

  return NextResponse.json({ task });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth({ module: "tasks", action: "delete" });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Task ID required." }, { status: 400 });
  }

  await prisma.weddingTask.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
