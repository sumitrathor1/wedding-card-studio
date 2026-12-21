import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/auth/rateLimit";
import { validateIndianPhone } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function POST(req: Request) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rl = checkRateLimit(`rsvp:${ip}`, 10, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many RSVP submissions. Please try again later." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const guestName = String(body.guestName || "").trim();
    const phone = validateIndianPhone(String(body.phone || ""));
    const attendeeCount = Math.max(1, Math.min(25, Number(body.attendeeCount) || 1));
    const attending = ["Attending", "Not Attending", "Maybe"].includes(
      body.attending
    )
      ? String(body.attending)
      : "Attending";
    const selectedEvents = Array.isArray(body.selectedEvents)
      ? body.selectedEvents.map(String)
      : [];
    const message = String(body.message || "").trim().slice(0, 500);

    if (!guestName || guestName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name." },
        { status: 400 }
      );
    }
    if (!phone) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    // Prevent unnecessary duplicate submissions from same phone
    const existing = await prisma.rsvpResponse.findFirst({
      where: { phone },
      orderBy: { createdAt: "desc" },
    });

    if (existing) {
      const updated = await prisma.rsvpResponse.update({
        where: { id: existing.id },
        data: {
          guestName,
          attendeeCount,
          attending,
          selectedEvents: JSON.stringify(selectedEvents),
          message,
        },
      });
      return NextResponse.json({
        rsvp: updated,
        updated: true,
        message: "Your RSVP response has been updated.",
      });
    }

    const created = await prisma.rsvpResponse.create({
      data: {
        guestName,
        phone,
        attendeeCount,
        attending,
        selectedEvents: JSON.stringify(selectedEvents),
        message,
      },
    });

    // Also sync RSVP status if guest exists in guest list
    await prisma.guest.updateMany({
      where: { phone },
      data: { rsvpStatus: attending },
    });

    return NextResponse.json(
      {
        rsvp: created,
        updated: false,
        message: "Thank you! Your RSVP has been recorded.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("RSVP error:", err);
    return NextResponse.json(
      { error: "Failed to submit RSVP." },
      { status: 500 }
    );
  }
}
